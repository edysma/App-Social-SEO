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
    // Riceviamo channelBreakdown dal frontend
    const { pedId, channelBreakdown } = await req.json();

    const { data: ped, error: pedError } = await supabase
      .from("peds")
      .select(`*, clients (*, brand_kits (*))`)
      .eq("id", pedId)
      .single();

    if (pedError || !ped) throw new Error("PED non trovato");

    const clientName = ped.clients.name;
    const objective = ped.objectives?.[0] || "Crescita";
    const brandKit = ped.clients.brand_kits?.[0] || {};
    const tone = brandKit.tone_of_voice || "Professionale";
    const visualStyle = brandKit.visual_style || "Fotorealistico";
    const negativeRules = brandKit.negative_rules?.length ? `VIETATO: ${brandKit.negative_rules.join(", ")}` : "";
    const goldenSamples = brandKit.golden_samples?.length ? `ISPIRATI A: "${brandKit.golden_samples.join('"\n"')}"` : "";

    const startDate = new Date(ped.start_date);
    const endDate = new Date(ped.end_date);

    // COSTRUZIONE DEL PROMPT DETTAGLIATO BASATO SUL BREAKDOWN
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
        requestDetails = `- Genera ${ped.posts_count || 5} post distribuiti sui canali attivi.`;
        totalPostsCalculated = ped.posts_count || 5;
    }

    const prompt = `
      Agisci come Social Media Manager per "${clientName}".
      Genera ESATTAMENTE ${totalPostsCalculated} post seguendo QUESTA DISTRIBUZIONE TASSATIVA:
      
      ${requestDetails}
      
      STRATEGIA:
      - Obiettivo: ${objective}
      - Tono: ${tone}
      - ${negativeRules}
      
      STILE (Golden Samples):
      ${goldenSamples}
      
      OUTPUT RICHIESTO (JSON Array puro):
      [
        {
          "channel": "Instagram/Facebook/LinkedIn/TikTok",
          "post_type": "Specific format (es. Reel, Story, Feed)",
          "copy_text": "Testo del post (Italiano)...",
          "media_prompt": "Descrizione visiva (Inglese) per AI (${visualStyle})..."
        }
      ]
      
      IMPORTANTE:
      - Rispettare esattamente il numero di post per canale richiesto.
      - NON inserire date nel JSON.
    `;

    // Chiamata AI
    const modelsToTry = ["gemini-2.0-flash-exp", "gemini-1.5-pro-002", "gemini-1.5-flash-002"];
    let text = "";
    
    for (const modelName of modelsToTry) {
        try {
            const model = genAI.getGenerativeModel({ model: modelName, generationConfig: { responseMimeType: "application/json" } });
            const result = await model.generateContent(prompt);
            text = result.response.text();
            if (text) break;
        } catch (e) { console.log(`Skip ${modelName}`); }
    }

    if (!text) throw new Error("AI non disponibile.");

    let cleanedText = text.trim().replace(/^```json/, '').replace(/^```/, '').replace(/```$/, '');
    let postsContent = JSON.parse(cleanedText);

    // DISTRIBUZIONE MATEMATICA DATE
    const totalDuration = endDate.getTime() - startDate.getTime();
    const interval = postsContent.length > 1 ? totalDuration / (postsContent.length - 1) : 0;

    const postsToSave = postsContent.map((post: any, index: number) => {
        const postTime = startDate.getTime() + (interval * index);
        const postDate = new Date(postTime);
        postDate.setHours(10, 0, 0, 0); // Orario fisso 10:00

        return {
            ped_id: pedId,
            channel: post.channel,
            post_type: post.post_type || "Image",
            scheduled_at: postDate.toISOString(),
            copy_text: post.copy_text,
            media_prompt: post.media_prompt,
            status: 'draft',
            media_urls: [] 
        };
    });

    const { error: saveError } = await supabase.from("social_posts").insert(postsToSave);
    if (saveError) throw saveError;

    return NextResponse.json({ success: true, count: postsToSave.length });

  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}