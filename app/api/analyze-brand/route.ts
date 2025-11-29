import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import * as cheerio from "cheerio";

export async function POST(req: Request) {
  console.log("🔵 API ANALYZE BRAND CHIAMATA");

  try {
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) throw new Error("Manca GOOGLE_API_KEY");

    const { websiteUrl, imageUrls } = await req.json();
    const genAI = new GoogleGenerativeAI(apiKey);

    // 1. SCRAPING SITO WEB (Testuale)
    let websiteText = "";
    if (websiteUrl) {
        try {
            console.log(`Scraping: ${websiteUrl}`);
            const res = await fetch(websiteUrl, { headers: { 'User-Agent': 'Mozilla/5.0 (Compatible; AI-Bot)' } });
            if (res.ok) {
                const html = await res.text();
                const $ = cheerio.load(html);
                // Rimuoviamo il rumore
                $('script, style, noscript, iframe, svg, nav, footer, header').remove();
                // Estraiamo testo pulito (primi 15.000 caratteri per stare nel contesto)
                websiteText = $('body').text().replace(/\s+/g, ' ').trim().substring(0, 15000);
            }
        } catch (e) {
            console.warn("Scraping fallito:", e);
            websiteText = "Impossibile accedere al sito web. Basati solo sulle immagini e sulla tua conoscenza.";
        }
    }

    // 2. PREPARAZIONE IMMAGINI (Multimodale)
    const imageParts = [];
    if (imageUrls && imageUrls.length > 0) {
        console.log(`Scaricamento ${imageUrls.length} immagini per analisi...`);
        for (const url of imageUrls) {
            try {
                const imgRes = await fetch(url);
                const arrayBuffer = await imgRes.arrayBuffer();
                const buffer = Buffer.from(arrayBuffer);
                imageParts.push({
                    inlineData: {
                        data: buffer.toString('base64'),
                        mimeType: imgRes.headers.get('content-type') || 'image/jpeg'
                    }
                });
            } catch (e) { console.warn("Errore download immagine analisi:", url); }
        }
    }

    // 3. PROMPT DI SISTEMA PER ANALISI
    const systemPrompt = `
      Sei un Brand Strategist di livello mondiale.
      Il tuo compito è analizzare il materiale fornito (Testo Sito Web + Screenshot Social) per decodificare il DNA del Brand.
      
      INPUT:
      - Testo grezzo del sito: "${websiteText.substring(0, 500)}..."
      - Screenshot dei profili social (Visualizza le immagini allegate).

      OBIETTIVO:
      Compila un Brand Kit completo restituendo ESCLUSIVAMENTE un oggetto JSON.
      
      SCHEMA JSON RICHIESTO:
      {
        "tone_of_voice": "Descrivi l'atteggiamento (es. Autorevole ma empatico, Ironico, Istituzionale...)",
        "target_audience": "Chi è il cliente ideale? (es. Gen Z appassionati di tech, Professionisti 40-50 anni...)",
        "visual_style": "Descrivi lo stile fotografico per un fotografo/AI (es. Luci calde, minimalismo, colori saturi, scatti candid...)",
        "color_palette": ["#HEX1", "#HEX2", "#HEX3", "#HEX4", "#HEX5"], // Estrai i colori dominanti dalle immagini e dal sito
        "product_info": "Riassunto dei prodotti/servizi chiave offerti e dei loro USP (Unique Selling Propositions).",
        "golden_samples": ["Esempio di frase/post tipico del brand", "Altro esempio di copy in stile"],
        "negative_rules": ["Cosa NON fare/dire (es. Non usare slang, non usare il verde, non essere troppo formali)"]
      }

      Non aggiungere markdown. Restituisci solo il JSON.
    `;

    // 4. CHIAMATA GEMINI VISION
    // Usiamo gemini-1.5-flash-002 o gemini-1.5-pro-002 perché sono ottimi con le immagini multiple
    const model = genAI.getGenerativeModel({ 
        model: "gemini-2.0-flash-exp", // O 1.5-pro se preferisci
        generationConfig: { responseMimeType: "application/json" }
    });

    const result = await model.generateContent([
        systemPrompt, 
        ...imageParts // Allega tutte le immagini
    ]);

    const textResponse = result.response.text();
    const jsonResponse = JSON.parse(textResponse);

    console.log("✅ Analisi completata");
    return NextResponse.json({ success: true, data: jsonResponse });

  } catch (error: any) {
    console.error("🔥 ERRORE ANALISI BRAND:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}