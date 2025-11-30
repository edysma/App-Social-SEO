import { NextResponse } from "next/server";
import { AIOrchestrator } from "@/lib/ai-orchestrator";

// FUNZIONE DI PULIZIA JSON
function cleanAndParseJSON(text: string) {
    try {
        let cleaned = text.replace(/```json/g, '').replace(/```/g, '').trim();
        const firstOpen = cleaned.indexOf('{');
        const lastClose = cleaned.lastIndexOf('}');
        if (firstOpen !== -1 && lastClose !== -1) {
            cleaned = cleaned.substring(firstOpen, lastClose + 1);
        }
        return JSON.parse(cleaned);
    } catch (error) {
        console.error("JSON Parse Error:", text);
        throw new Error("Formato risposta non valido");
    }
}

export async function POST(req: Request) {
  console.log("🔵 API POST EDITOR CHIAMATA (Via Gateway)");

  try {
    const { messages, currentPost } = await req.json();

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

    // Preparazione Messaggio Utente Multimodale per l'Orchestrator
    // L'Orchestrator accetta un array di parti (testo o immagini inlineData)
    // Dobbiamo prendere l'ultimo messaggio dell'utente (o ricostruire la storia se il modello supporta chat)
    // Per semplicità con questo Orchestrator v1, prendiamo l'ultimo messaggio + contesto testuale della storia.
    
    const lastMsg = messages[messages.length - 1];
    const historyText = messages.slice(0, -1).map((m: any) => `[${m.role.toUpperCase()}]: ${m.content}`).join("\n");

    const userMessageParts: any[] = [];
    
    // 1. Aggiungiamo il testo (Storia + Nuova richiesta)
    const promptText = `
    STORIA DELLA CHAT:
    ${historyText}

    NUOVA RICHIESTA UTENTE:
    ${lastMsg.content || "(Solo immagine allegata)"}

    (Rispondi ora come AI in JSON)
    `;
    userMessageParts.push({ text: promptText });

    // 2. Aggiungiamo l'immagine se presente nell'ultimo messaggio
    if (lastMsg.image) {
        const matches = lastMsg.image.match(/^data:([^;]+);base64,(.+)$/);
        if (matches) {
            userMessageParts.push({
                inlineData: { mimeType: matches[1], data: matches[2] }
            });
        }
    }

    // --- CHIAMATA GATEWAY ---
    // Usiamo il task 'COPYWRITER' o potremmo crearne uno specifico 'EDITOR'
    const textResponse = await AIOrchestrator.execute({
        task: 'COPYWRITER', 
        systemInstruction: systemPromptText,
        userMessage: userMessageParts, // Passiamo l'array multimodale
        jsonMode: true
    });

    // Parsing sicuro
    const parsedData = cleanAndParseJSON(textResponse);
    
    return NextResponse.json(parsedData);

  } catch (error: any) {
    console.error("🔥 ERRORE POST EDITOR:", error);
    return NextResponse.json({ 
        reply: `Ho riscontrato un errore tecnico (${error.message}). Riprova.`, 
        updates: {} 
    });
  }
}