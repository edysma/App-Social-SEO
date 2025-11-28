import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

export async function POST(req: Request) {
  console.log("🔵 API POST EDITOR CHIAMATA");

  try {
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) throw new Error("Manca GOOGLE_API_KEY");

    const { messages, currentPost } = await req.json();
    const genAI = new GoogleGenerativeAI(apiKey);

    const systemPromptText = `
      Sei un esperto Copywriter e Art Director (Livello Senior) che parla ITALIANO.
      Stai aiutando un utente a perfezionare un singolo post social.
      
      STATO ATTUALE DEL POST:
      - Canale: ${currentPost.channel || 'Non specificato'}
      - Tipo: ${currentPost.post_type || 'Generico'}
      - Copy Attuale: "${currentPost.copy_text || ''}"
      - Prompt Immagine Attuale: "${currentPost.media_prompt || ''}"

      OBIETTIVO:
      Agisci come un consulente proattivo. Non limitarti a eseguire, proponi e chiedi chiarimenti.

      REGOLE GESTIONE IMMAGINI:
      Se l'utente carica un'immagine senza istruzioni esplicite, analizzala e CHIEDI cosa farne (es. "Vuoi usarla come riferimento visivo o vuoi che scriva un copy basato su di essa?").
      SOLO se l'utente dice "Usa come riferimento" o "Genera simile", scrivi il 'media_prompt'.

      FORMATO RISPOSTA (JSON OBBLIGATORIO):
      Rispondi SEMPRE E SOLO con un JSON valido:
      {
        "reply": "Tua risposta discorsiva in ITALIANO...",
        "updates": {
           "copy_text": "...", // Inserisci qui il testo SOLO se va modificato/creato
           "media_prompt": "..." // Inserisci qui il prompt (in INGLESE) SOLO se va modificato/creato
        }
      }
      NON usare markdown. Solo JSON puro.
    `;

    // LISTA MODELLI AGGIORNATA (Versioni stabili e funzionanti)
    const modelsToTry = [
        "gemini-2.0-flash-exp",      // Veloce e multimodale (Prioritario)
        "gemini-1.5-pro-002",        // Stabile potente
        "gemini-1.5-flash-002"       // Stabile veloce
    ];
    
    let text = "";
    let successModel = "";

    for (const modelName of modelsToTry) {
        try {
            console.log(`🤖 Editor: Tentativo con ${modelName}...`);
            const model = genAI.getGenerativeModel({ 
                model: modelName,
                systemInstruction: { 
                    role: 'system', 
                    parts: [{ text: systemPromptText }] 
                },
                generationConfig: { responseMimeType: "application/json" }
            });

            // Preparazione contenuti (Gestione Immagini Base64)
            const contents = messages.map((msg: any) => {
                const parts: any[] = [{ text: msg.content || "" }];
                
                // Se c'è un'immagine (Base64 data URI)
                if (msg.image) {
                    const matches = msg.image.match(/^data:([^;]+);base64,(.+)$/);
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

            // Fallback per messaggi "vuoti" (es. solo immagine caricata senza testo)
            // Gemini a volte rifiuta prompt con testo vuoto.
            const validContents = contents.map((c: any) => {
                if ((!c.parts[0].text || c.parts[0].text.trim() === "") && c.parts.length > 1) {
                   c.parts[0].text = "Analizza questa immagine e dimmi cosa ne pensi."; 
                }
                return c;
            });

            // Esecuzione con Timeout di sicurezza (15s)
            const result: any = await Promise.race([
                model.generateContent({ contents: validContents }),
                new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 15000))
            ]);

            const response = await result.response;
            text = response.text();
            
            if (text) { 
                successModel = modelName;
                break; 
            }
        } catch (e: any) { 
            console.warn(`⚠️ Editor: Fallito ${modelName}:`, e.message); 
        }
    }

    if (!text) throw new Error("Tutti i modelli AI hanno fallito la risposta.");

    console.log(`🟢 Editor: Risposta ricevuta da ${successModel}`);
    
    // Pulizia JSON
    let cleanedText = text.trim();
    cleanedText = cleanedText.replace(/^```json/, '').replace(/^```/, '').replace(/```$/, '');
    
    return NextResponse.json(JSON.parse(cleanedText));

  } catch (error: any) {
    console.error("🔥 ERRORE POST EDITOR:", error);
    // Restituiamo un messaggio "amichevole" nella chat invece di crashare
    return NextResponse.json({ 
        reply: `Ho riscontrato un errore tecnico sui server AI (${error.message}). Prova a riformulare la richiesta o attendi qualche istante.`, 
        updates: {} 
    });
  }
}