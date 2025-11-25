import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

export async function POST(req: Request) {
  try {
    if (!process.env.GOOGLE_API_KEY) throw new Error("Manca API Key");

    const { messages, currentPost } = await req.json();
    const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);

    const systemPromptText = `
      Sei un esperto Copywriter e Art Director (Livello Senior) che parla ITALIANO.
      Stai aiutando un utente a perfezionare un singolo post social.
      
      STATO ATTUALE DEL POST:
      - Canale: ${currentPost.channel}
      - Tipo: ${currentPost.post_type}
      - Copy Attuale: "${currentPost.copy_text || ''}"
      - Prompt Immagine Attuale: "${currentPost.media_prompt || ''}"

      OBIETTIVO:
      Agisci come un consulente proattivo. Non limitarti a eseguire, proponi e chiedi chiarimenti.

      GESTIONE IMMAGINI (PRIORITÀ MASSIMA):
      Se l'ultimo messaggio dell'utente contiene un'immagine (o se l'ha appena caricata) e NON contiene istruzioni specifiche:
      1. FERMATI. Non generare nulla.
      2. Analizza brevemente l'immagine.
      3. CHIEDI all'utente cosa vuole fare, offrendo opzioni:
         - "Vuoi usare questa foto come RIFERIMENTO VISIVO per crearne una simile?"
         - "Vuoi che scriva un COPY basato su questa immagine?"
         - "Vuoi estrarre dettagli tecnici?"
      
      SOLO se l'utente ti dice "Usa come riferimento" o "Genera simile", allora scrivi il 'media_prompt'.

      REGOLE LINGUISTICHE:
      1. CHAT: Rispondi sempre in ITALIANO.
      2. COPY DEL POST: Scrivi in ITALIANO.
      3. PROMPT IMMAGINE (media_prompt): **SCRIVILO IN ITALIANO**.
         - Descrivi soggetto, stile, luci, atmosfera.
         - Esempio: "Foto professionale di un panettone artigianale su tavolo di legno, luce calda natalizia, alta risoluzione."
         - NON chiedere testo nell'immagine.

      FORMATO RISPOSTA JSON:
      {
        "reply": "Tua risposta discorsiva...",
        "updates": {
           "copy_text": "...", // Solo se serve modificarlo
           "media_prompt": "..." // Solo se serve modificarlo
        }
      }
    `;

    // Usiamo i modelli più intelligenti per capire il contesto
    const modelsToTry = [
        "gemini-2.0-flash-exp", 
        "gemini-1.5-pro",
        "gemini-1.5-flash"
    ];
    
    let text = "";
    let success = false;

    for (const modelName of modelsToTry) {
        try {
            const model = genAI.getGenerativeModel({ 
                model: modelName,
                systemInstruction: { 
                    role: 'system', 
                    parts: [{ text: systemPromptText }] 
                },
                generationConfig: { responseMimeType: "application/json" }
            });

            const contents = messages.map((msg: any) => {
                const parts: any[] = [{ text: msg.content || "" }];
                if (msg.image) {
                    const matches = msg.image.match(/^data:(.+);base64,(.+)$/);
                    if (matches) {
                        parts.push({
                            inlineData: { mimeType: matches[1], data: matches[2] }
                        });
                    }
                }
                return {
                    role: msg.role === 'user' ? 'user' : 'model',
                    parts: parts
                };
            });

            // Fallback per messaggi vuoti
            const validContents = contents.map((c: any) => {
                if (c.parts[0].text === "" && c.parts.length > 1) {
                   c.parts[0].text = "Ho caricato questa immagine."; 
                }
                return c;
            });

            const result = await model.generateContent({ contents: validContents });
            const response = await result.response;
            text = response.text();
            
            if (text) { success = true; break; }
        } catch (e) { console.log(`Editor skip ${modelName}`, e); }
    }

    if (!success) throw new Error("AI non risponde.");
    
    let cleanedText = text.trim();
    cleanedText = cleanedText.replace(/^```json/, '').replace(/^```/, '').replace(/```$/, '');
    
    return NextResponse.json(JSON.parse(cleanedText));

  } catch (error: any) {
    console.error("Errore Chat Editor:", error);
    return NextResponse.json({ 
        reply: "Ho avuto un problema tecnico. Riprova.", 
        updates: {} 
    });
  }
}