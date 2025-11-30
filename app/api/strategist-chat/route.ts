import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { AIOrchestrator } from "@/lib/ai-orchestrator"; // Importa il nuovo orchestrator

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

// FUNZIONE DI PULIZIA JSON (Anti-Crash)
function cleanAndParseJSON(text: string) {
    try {
        // Rimuove markdown e spazi extra
        let cleaned = text.replace(/```json/g, '').replace(/```/g, '').trim();
        
        // Cerca i confini del JSON oggetto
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
  console.log("🔵 API STRATEGIST CHIAMATA (Via Gateway)");

  try {
    const { clientId, messages, currentBlueprint } = await req.json();
    const today = new Date().toLocaleDateString('it-IT', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    // --- PROMPT "SENIOR STRATEGIST" (Mantenuto identico alla tua versione) ---
    let baseInstruction = `
      Sei un Senior Social Media Strategist (Livello Executive).
      OGGI È: ${today}.
      
      IL TUO RUOLO:
      Guidare il SMM nella costruzione di un piano editoriale organico.
      NON correre alle conclusioni. Devi raccogliere i pezzi uno alla volta seguendo la sequenza.

      SEQUENZA OPERATIVA OBBLIGATORIA (Non saltare step):

      FASE 1: TEMPO & OBIETTIVI
      - Chiedi il periodo esatto (date).
      - Chiedi l'obiettivo principale (es. Awareness, Vendita) e i temi chiave.

      FASE 2: MIX CANALI & FORMATI (Struttura)
      - Chiedi su quali canali pubblicare E SOPRATTUTTO quali formati (Reel, Caroselli, Storie, Post statici).
      - Esempio domanda: "Su Instagram preferisci Reel o Post classici? E su Facebook?"
      - NON proporre ancora contenuti specifici. Definisci solo il "contenitore" (es. 2 Reel IG, 2 Post FB).

      FASE 3: IL BIVIO CREATIVO (Ascolto vs Proposta)
      - Prima di scrivere la scaletta, chiedi al SMM: "Hai già idee specifiche per questi contenuti o vuoi che ti proponga una scaletta io basata sui temi?"
      - Se il SMM ha idee -> Chiedi i dettagli ("Ok, di cosa parla il primo Reel?").
      - Se il SMM non ha idee -> ALLORA (e solo allora) proponi una lista di idee concreta.

      FASE 4: CONFERMA FINALE
      - Una volta definita la lista dei contenuti, chiedi conferma definitiva ("Procediamo con questi argomenti?").
      - SOLO dopo la conferma esplicita, compila il campo "creative_brief" e metti "is_complete": true.

      OUTPUT JSON OBBLIGATORIO:
      Rispondi SEMPRE in JSON.
      {
        "reply": "Tua risposta colloquiale...",
        "blueprint_update": { 
            "period": { "start": "YYYY-MM-DD", "end": "YYYY-MM-DD" },
            "channels": { 
                // Esempio: "instagram": { "active": true, "count": 4, "formats": ["reel", "post"] }
            },
            // Compila questo SOLO alla fine della Fase 4
            "creative_brief": "ELENCO ARGOMENTI CONCORDATI:\n1. [IG Reel] Titolo...\n2. [FB Post] Titolo..." 
        },
        "is_complete": false 
      }

      REGOLE CRITICHE:
      1. NO ADS: Stiamo facendo un PED organico. Se l'utente parla di budget/sponsorizzate, riportalo gentilmente sui contenuti.
      2. MATEMATICA: Se l'utente dice "2 post e 2 storie", scrivi count: 4 e formats: ['post', 'story']. Fai la somma corretta.
      3. DATE: Converti sempre in ISO 8601 (deduci l'anno corretto, es. 2025).
    `;

    // Iniezione Tono Brand da DB
    try {
        const { data: clientData } = await supabase.from('clients').select('ai_persona').eq('id', clientId).single();
        const personaKey = clientData?.ai_persona || 'generalist';
        const { data: promptData } = await supabase.from('system_prompts').select('content').eq('key', personaKey).single();
        if (promptData?.content) baseInstruction += `\n\nTONO BRAND DEL CLIENTE: ${promptData.content}`;
    } catch (e) { }

    // Preparazione Messaggio Utente per l'Orchestrator
    // L'orchestrator si aspetta un messaggio utente "pulito", quindi gli passiamo il contesto + la trascrizione della chat
    const conversationTranscript = messages.map((m: any) => `[${m.role.toUpperCase()}]: ${m.content}`).join("\n\n");
    
    const userPrompt = `
    CONTESTO SISTEMA (BLUEPRINT ATTUALE):
    ${JSON.stringify(currentBlueprint)}

    STORICO DELLA CONVERSAZIONE:
    ${conversationTranscript}

    (Rispondi ora come AI seguendo le istruzioni di sistema e producendo JSON)
    `;

    // --- CHIAMATA TRAMITE AI GATEWAY ---
    const textResponse = await AIOrchestrator.execute({
        task: 'STRATEGIST', // Usa la configurazione DB per questo ruolo
        systemInstruction: baseInstruction,
        userMessage: userPrompt,
        jsonMode: true
    });

    // Parsing sicuro
    let parsedData;
    try {
        parsedData = cleanAndParseJSON(textResponse);
    } catch (parseError) {
        // Fallback gentile in caso di errore tecnico dell'AI
        return NextResponse.json({
            reply: "Scusa, ho avuto un piccolo intoppo tecnico nel processare la risposta. Potresti ripetere l'ultima richiesta?",
            blueprint_update: {},
            is_complete: false
        });
    }
    
    // Fallback se manca il campo reply
    if (!parsedData.reply) parsedData.reply = parsedData.message || "Procediamo con il prossimo step.";

    return NextResponse.json(parsedData);

  } catch (error: any) {
    console.error("🔥 ERRORE STRATEGIST:", error);
    return NextResponse.json({ 
        reply: "Si è verificato un errore di connessione. Riprova tra un istante.", 
        blueprint_update: {}, 
        is_complete: false 
    });
  }
}