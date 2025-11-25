import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: Request) {
  try {
    // Riceviamo anche currentMedia se volessimo aggiungere slide in futuro
    const { postId, prompt, currentMedia = [] } = await req.json();

    if (!prompt) throw new Error("Manca il prompt dell'immagine");

    const apiKey = process.env.GOOGLE_API_KEY;
    
    // 1. Chiamiamo Google Gemini 3 (NanoBanana Pro)
    // Endpoint generateContent (diverso da Imagen 4)
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-image-preview:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ 
            parts: [{ text: prompt }] 
        }],
        generationConfig: {
            responseModalities: ["IMAGE"], // Forza la risposta come immagine
        }
      })
    });

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Errore NanoBanana: ${errText}`);
    }

    const data = await response.json();
    
    // Estrazione specifica per Gemini 3
    const imagePart = data.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData);
    const base64Image = imagePart?.inlineData?.data;

    if (!base64Image) throw new Error("Nessuna immagine generata da NanoBanana");

    // 2. Convertiamo Base64 in Buffer e Upload
    const buffer = Buffer.from(base64Image, 'base64');
    const fileName = `post_${postId}_${Date.now()}.png`;
    
    const { error: uploadError } = await supabase
      .storage
      .from('generated-media') 
      .upload(fileName, buffer, {
        contentType: 'image/png',
        upsert: true
      });

    if (uploadError) throw uploadError;

    // 3. Otteniamo URL Pubblico
    const { data: publicUrlData } = supabase
      .storage
      .from('generated-media')
      .getPublicUrl(fileName);

    const newImageUrl = publicUrlData.publicUrl;

    // 4. Aggiorniamo il DB (LOGICA CAROSELLO)
    // Invece di 'media_url' stringa, usiamo 'media_urls' array JSONB.
    // Per ora, ogni volta che generi, creiamo una nuova lista con 1 sola immagine (la copertina).
    // In futuro, potremo fare [...currentMedia, newImageUrl] per aggiungere slide.
    const updatedMediaList = [newImageUrl];

    const { error: dbError } = await supabase
      .from('social_posts')
      .update({ 
        media_urls: updatedMediaList, // Nota il plurale!
        status: 'draft' 
      })
      .eq('id', postId);

    if (dbError) throw dbError;

    // Restituiamo sia l'URL singolo (per retrocompatibilità) che la lista
    return NextResponse.json({ 
        success: true, 
        imageUrl: newImageUrl, 
        mediaList: updatedMediaList 
    });

  } catch (error: any) {
    console.error("ERRORE IMMAGINE:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}