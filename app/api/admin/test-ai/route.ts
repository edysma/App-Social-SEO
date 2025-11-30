import { NextResponse } from "next/server";
import { AIOrchestrator } from "@/lib/ai-orchestrator";

export async function POST(req: Request) {
  try {
    // Il pannello Admin ci manda i parametri da testare
    const { task, message, overrideModel } = await req.json();

    // Chiamata standard all'orchestrator
    // Nota: In un'implementazione avanzata, passeremmo 'overrideModel' all'orchestrator
    // per testare un modello specifico senza salvare la config nel DB.
    // Per ora testiamo la configurazione ATTIVA per quel task.
    
    const response = await AIOrchestrator.execute({
        task: task,
        systemInstruction: "Sei in modalità TEST. Rispondi brevemente.",
        userMessage: message,
        jsonMode: false
    });

    return NextResponse.json({ success: true, reply: response });

  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}