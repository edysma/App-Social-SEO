import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { GoogleGenerativeAI } from "@google/generative-ai";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: Request) {
  try {
    if (!process.env.GOOGLE_API_KEY) throw new Error("Manca API Key");

    const { clientId, messages, currentBlueprint } = await req.json();
    const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);

    // 1. Recupera Persona
    const { data: clientData } = await supabase
      .from('clients')
      .select('ai_persona')
      .eq('id', clientId)
      .single();

    const personaKey = clientData?.ai_persona || 'generalist';

    const { data: promptData } = await supabase
      .from('system_prompts')
      .select('content')
      .eq('key', personaKey)
      .single();

    const defaultPrompt = "Sei un assistente marketing. Rispondi in JSON.";
    const systemInstructionText = promptData?.content || defaultPrompt;

    // 2. History
    const chatHistory = [
      {
        role: "user",
        parts: [{ text: `SYSTEM CONTEXT:
        - Blueprint Attuale: ${JSON.stringify(currentBlueprint)}
        - ISTRUZIONE: Rispondi SEMPRE in JSON.
        - NON usare markdown.` }]
      },
      ...messages.map((msg: any) => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.content }]
      }))
    ];

    // 3. Logica AI con FIX SUI TIPI
    const modelsToTry = ["gemini-1.5-flash", "gemini-pro"];
    let text = "";
    let success = false;

    for (const modelName of modelsToTry) {
        try {
            const model = genAI.getGenerativeModel({ 
                model: modelName,
                // FIX: Specifichiamo esplicitamente il ruolo 'system' per risolvere l'errore TS2322
                systemInstruction: { 
                    role: 'system', 
                    parts: [{ text: systemInstructionText }] 
                },
                generationConfig: { responseMimeType: "application/json" }
            });
            
            const result = await model.generateContent({ contents: chatHistory });
            const response = await result.response;
            text = response.text();
            if (text) { success = true; break; }
        } catch (e) { console.log(`Skip ${modelName}`); }
    }

    if (!success) throw new Error("AI non risponde.");

    // 4. Pulizia
    let cleanedText = text.trim();
    cleanedText = cleanedText.replace(/^```json/, '').replace(/^```/, '').replace(/```$/, '');
    const parsedResponse = JSON.parse(cleanedText);

    return NextResponse.json(parsedResponse);

  } catch (error: any) {
    console.error("Errore Strategist:", error);
    return NextResponse.json({ reply: "Errore tecnico AI.", blueprint_update: {} });
  }
}