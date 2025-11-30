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

    const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);
    // Riceviamo channelBreakdown dal frontend (il piano dettagliato deciso nel wizard)
    const { pedId, channelBreakdown } = await req.json();

    // 1. Recupera dati PED e BRAND KIT
    const { data: ped, error: pedError } = await supabase
      .from("peds")
      .select(`*, clients (*, brand_kits (*))`)
      .eq("id", pedId)
      .single();

    if (pedError || !ped) throw new Error("PED non trovato");

    const clientName = ped.clients.name;
    const objective = ped.objectives?.[0] || "Crescita";
    
    // Brand Kit Info
    const brandKit = ped.clients.brand_kits?.[0] || {};
    const tone = brandKit.tone_of_voice || "Professionale";
    const visualStyle = brandKit.visual_style || "Fotorealistico";
    const negativeRules = brandKit.negative_rules?.length ? `VIETATO: ${brandKit.negative_rules.join(", ")}` : "";
    const goldenSamples = brandKit.golden_samples?.length ? `ISPIRATI A: "${brandKit.golden_samples.join('"\n"')}"` : "";

    // Date
    const startDate = new Date(ped.start_date);
    const endDate = new Date(ped.end_date);

    // 2. COSTRUZIONE PROMPT BASATO SUL BREAKDOWN
    let requestDetails = "";
    let totalPostsCalculated = 0;

    if (channelBreakdown) {
        // Se abbiamo il breakdown dettagliato dal Wizard
        Object.entries(channelBreakdown).forEach(([channel, data]: any) => {
            if (data.active && data.count > 0) {
                const formats = data.formats && data.formats.length > 0 ? data.formats.join("/") : "Feed";
                requestDetails += `- ${data.count} post per ${channel} (Formati preferiti: ${formats})\n`;
                totalPostsCalculated += data.count;
            }
        });
    } else {
        // Fallback se manca il breakdown (es. rigenerazione manuale futura)
        requestDetails = `- Genera ${ped.posts_count || 5} post distribuiti sui canali attivi (${ped.channels?.join(', ')}).`;
        totalPostsCalculated = ped.posts_count || 5;
    }

    // Prompt Senior Copywriter
    const prompt = `
      Agisci come Senior Social Media Copywriter per il cliente "${clientName}".
      Genera ESATTAMENTE ${totalPostsCalculated} post seguendo QUESTA DISTRIBUZIONE TASSATIVA:
      
      ${requestDetails}
      
      GUIDA STRATEGICA:
      - Obiettivo: ${objective}
      - Tono: ${tone}
      - ${negativeRules}
      
      ISTRUZIONI DI SCRITTURA (Advanced):
      1. HOOK: La prima riga deve catturare l'attenzione (Domanda, Affermazione forte, "Lo sapevi che...").
      2. CORPO: Valore reale, niente frasi fatte o aziendalese vuoto.
      3. CTA: Chiara e unica per post (es. "Salva il post", "Clicca il link", "Rispondi nei commenti").
      4. VISUAL: Nel 'media_prompt', specifica se serve una "FOTO" (realistica) o una "GRAFICA" (testo su immagine/infografica). Descrivi il soggetto in INGLESE.
      
      STILE (Golden Samples):
      ${goldenSamples}
      
      OUTPUT RICHIESTO (JSON Array puro):
      [
        {
          "channel": "Instagram/Facebook/LinkedIn/TikTok",
          "post_type": "Specific format (es. Reel, Story, Feed)",
          "copy_text": "Testo del post completo (Italiano)...",
          "media_prompt": "Descrizione visiva (Inglese) per AI (${visualStyle})..."
        }
      ]
      
      IMPORTANTE:
      - Rispettare esattamente il numero di post per canale richiesto.
      - NON inserire date nel JSON. Le calcoleremo noi matematicamente.
    `;

    // 3. Chiamata AI con Fallback Modelli
    const modelsToTry = ["gemini-2.0-flash-exp", "gemini-1.5-pro-002", "gemini-1.5-flash-002"];
    let text = "";
    let successModel = "";
    
    for (const modelName of modelsToTry) {
        try {
            console.log(`Generazione PED con modello: ${modelName}`);
            const model = genAI.getGenerativeModel({ model: modelName, generationConfig: { responseMimeType: "application/json" } });
            const result = await model.generateContent(prompt);
            text = result.response.text();
            if (text) {
                successModel = modelName;
                break;
            }
        } catch (e: any) { console.log(`Skip ${modelName}: ${e.message}`); }
    }

    if (!text) throw new Error("AI non disponibile su nessun modello.");

    // 4. Parsing e Pulizia
    let cleanedText = text.trim().replace(/^```json/, '').replace(/^```/, '').replace(/```$/, '');
    let postsContent = JSON.parse(cleanedText);

    // Se l'AI ne ha generati troppi o pochi, adattiamo l'array ma cerchiamo di rispettare il breakdown
    // (Per ora ci fidiamo che Gemini segua l'istruzione "ESATTAMENTE", ma potremmo tagliare l'array qui se necessario)

    // 5. DISTRIBUZIONE MATEMATICA DATE
    const totalDuration = endDate.getTime() - startDate.getTime();
    // Se c'è più di 1 post, dividiamo l'intervallo. Se 1 solo, lo mettiamo all'inizio o a metà.
    const interval = postsContent.length > 1 ? totalDuration / (postsContent.length - 1) : 0;

    const postsToSave = postsContent.map((post: any, index: number) => {
        // Calcolo matematico della data
        const postTime = startDate.getTime() + (interval * index);
        const postDate = new Date(postTime);
        
        // Impostiamo orario fisso (es. 10:00) per evitare problemi di fuso orario a mezzanotte
        postDate.setHours(10, 0, 0, 0);

        return {
            ped_id: pedId,
            channel: post.channel,
            post_type: post.post_type || "Image",
            scheduled_at: postDate.toISOString(),
            copy_text: post.copy_text,
            media_prompt: post.media_prompt,
            status: 'draft',
            media_urls: [] // Array vuoto per i media
        };
    });

    // 6. Salvataggio nel DB
    const { error: saveError } = await supabase.from("social_posts").insert(postsToSave);
    if (saveError) throw saveError;

    return NextResponse.json({ success: true, count: postsToSave.length, model: successModel });

  } catch (error: any) {
    console.error("ERRORE GENERAZIONE PED:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}