import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Configura Supabase
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: Request) {
  try {
    const { postId, prompt } = await req.json();

    if (!prompt) throw new Error("Manca il prompt dell'immagine");

    // 1. Chiamiamo Google Imagen 4 (via REST API diretta per sicurezza)
    const apiKey = process.env.GOOGLE_API_KEY;
    // Usiamo il modello esatto che hai nella lista: imagen-4.0-generate-001
    const url = `https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-generate-001:predict?key=${apiKey}`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        instances: [{ prompt: prompt }],
        parameters: {
          sampleCount: 1,
          aspectRatio: "1:1" // Quadrato per Instagram/Feed
        }
      })
    });

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Errore Google Imagen: ${errText}`);
    }

    const data = await response.json();
    
    // Imagen restituisce l'immagine in Base64
    const base64Image = data.predictions?.[0]?.bytesBase64Encoded;
    if (!base64Image) throw new Error("Nessuna immagine generata");

    // 2. Convertiamo Base64 in un file vero (Buffer)
    const buffer = Buffer.from(base64Image, 'base64');

    // 3. Carichiamo su Supabase Storage
    const fileName = `post_${postId}_${Date.now()}.png`;
    const { data: uploadData, error: uploadError } = await supabase
      .storage
      .from('generated-media') 
      .upload(fileName, buffer, {
        contentType: 'image/png',
        upsert: true
      });

    if (uploadError) throw uploadError;

    // 4. Otteniamo l'URL pubblico
    const { data: publicUrlData } = supabase
      .storage
      .from('generated-media')
      .getPublicUrl(fileName);

    const publicUrl = publicUrlData.publicUrl;

    // 5. Aggiorniamo il Post nel Database
    const { error: dbError } = await supabase
      .from('social_posts')
      .update({ 
        media_url: publicUrl,
        status: 'draft' 
      })
      .eq('id', postId);

    if (dbError) throw dbError;

    return NextResponse.json({ success: true, imageUrl: publicUrl });

  } catch (error: any) {
    console.error("ERRORE IMMAGINE:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}