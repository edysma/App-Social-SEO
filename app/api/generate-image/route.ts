import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: Request) {
  try {
    // Riceviamo currentMedia e postType per gestire il formato
    const { postId, prompt, currentMedia = [], postType = 'square' } = await req.json();

    if (!prompt) throw new Error("Manca il prompt dell'immagine");

    // 1. RECUPERO CONFIGURAZIONE AI DAL DB (Centralizzata)
    // Cerchiamo quale modello è assegnato al task 'VISUAL'
    const { data: route } = await supabase
        .from('ai_routing')
        .select('primary_model_id')
        .eq('task_name', 'VISUAL')
        .single();

    // Fallback se il DB non risponde o non è configurato
    const modelId = route?.primary_model_id || 'gemini-3-pro-image-preview';
    
    // NOTA: In produzione, l'API Key dovrebbe venire dal DB (tabella ai_providers) decriptata.
    // Per ora usiamo la master key d'ambiente per semplicità.
    const apiKey = process.env.GOOGLE_API_KEY;

    // 2. MAPPING FORMATO -> ASPECT RATIO
    let aspectRatio = "1:1";
    const type = postType.toLowerCase();

    if (type.includes('story') || type.includes('reel') || type.includes('9:16')) {
        aspectRatio = "9:16";
    } else if (type.includes('landscape') || type.includes('video') || type.includes('16:9')) {
        aspectRatio = "16:9";
    } else if (type.includes('portrait') || type.includes('4:5')) {
        aspectRatio = "4:5";
    }
    
    // Arricchiamo il prompt con l'aspect ratio per Gemini
    const enhancedPrompt = `${prompt} --aspect_ratio ${aspectRatio}`;

    console.log(`Generazione Img con modello [${modelId}] - Formato: ${aspectRatio}`);

    // 3. CHIAMATA API (Dinamica in base al modello del DB)
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ 
            parts: [{ text: enhancedPrompt }] 
        }],
        generationConfig: {
            responseModalities: ["IMAGE"], // Specifica output immagine
        }
      })
    });

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Errore AI Visual (${modelId}): ${errText}`);
    }

    const data = await response.json();
    
    // Estrazione immagine (compatibile con Gemini Vision)
    const imagePart = data.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData);
    const base64Image = imagePart?.inlineData?.data;

    if (!base64Image) throw new Error("Nessuna immagine generata dall'AI");

    // 4. UPLOAD SU SUPABASE STORAGE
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

    // 5. AGGIORNAMENTO DB (Aggiunge al carosello)
    const updatedMediaList = [...currentMedia, newImageUrl];

    const { error: dbError } = await supabase
      .from('social_posts')
      .update({ 
        media_urls: updatedMediaList,
        status: 'draft' 
      })
      .eq('id', postId);

    if (dbError) throw dbError;

    return NextResponse.json({ success: true, imageUrl: newImageUrl, mediaList: updatedMediaList });

  } catch (error: any) {
    console.error("ERRORE GENERAZIONE IMG:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}