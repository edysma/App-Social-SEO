import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: Request) {
  try {
    const { postId, prompt, currentMedia = [], postType = 'square' } = await req.json();

    if (!prompt) throw new Error("Manca il prompt dell'immagine");

    const apiKey = process.env.GOOGLE_API_KEY;
    
    // 1. MAPPING FORMATO -> ASPECT RATIO
    // NanoBanana (Gemini 3 Image) accetta aspect ratio specifici
    let aspectRatio = "1:1";
    const type = postType.toLowerCase();

    if (type.includes('story') || type.includes('reel') || type.includes('9:16')) {
        aspectRatio = "9:16";
    } else if (type.includes('landscape') || type.includes('video') || type.includes('16:9')) {
        aspectRatio = "16:9";
    } else if (type.includes('portrait') || type.includes('4:5')) {
        aspectRatio = "4:5";
    }
    
    // Arricchiamo il prompt per sicurezza (ridondanza semantica)
    const enhancedPrompt = `${prompt} --aspect_ratio ${aspectRatio}`;

    console.log(`Generazione Img: ${aspectRatio} per tipo ${type}`);

    // 2. Chiamata a Gemini 3 Image (NanoBanana)
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-image-preview:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ 
            parts: [{ text: enhancedPrompt }] 
        }],
        generationConfig: {
            responseModalities: ["IMAGE"],
            // NOTA: Se l'API ufficiale supporta il parametro 'aspectRatio' diretto nella config, va qui.
            // Altrimenti ci affidiamo al prompt engineering fatto sopra.
            // Per ora manteniamo la config standard.
        }
      })
    });

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Errore NanoBanana: ${errText}`);
    }

    const data = await response.json();
    const imagePart = data.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData);
    const base64Image = imagePart?.inlineData?.data;

    if (!base64Image) throw new Error("Nessuna immagine generata");

    // 3. Upload su Supabase
    const buffer = Buffer.from(base64Image, 'base64');
    const fileName = `post_${postId}_${aspectRatio.replace(':','-')}_${Date.now()}.png`;
    
    const { error: uploadError } = await supabase.storage
      .from('generated-media') 
      .upload(fileName, buffer, { contentType: 'image/png', upsert: true });

    if (uploadError) throw uploadError;

    const { data: publicUrlData } = supabase.storage
      .from('generated-media')
      .getPublicUrl(fileName);

    const newImageUrl = publicUrlData.publicUrl;
    
    // Gestione Array (Carosello)
    const updatedMediaList = [...currentMedia, newImageUrl];

    const { error: dbError } = await supabase
      .from('social_posts')
      .update({ media_urls: updatedMediaList, status: 'draft' })
      .eq('id', postId);

    if (dbError) throw dbError;

    return NextResponse.json({ success: true, imageUrl: newImageUrl, mediaList: updatedMediaList });

  } catch (error: any) {
    console.error("ERRORE IMMAGINE:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}