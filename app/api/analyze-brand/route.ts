import { NextResponse } from "next/server";
import * as cheerio from "cheerio";
import { URL } from "url";
import { AIOrchestrator } from "@/lib/ai-orchestrator";

// Helper per scaricare e pulire una pagina
async function fetchAndClean(url: string) {
    try {
        const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Compatible; AI-Bot)' } });
        if (!res.ok) return "";
        const html = await res.text();
        const $ = cheerio.load(html);
        $('script, style, noscript, iframe, svg, nav, footer, header, .cookie-banner').remove();
        return $('body').text().replace(/\s+/g, ' ').trim();
    } catch (e) { return ""; }
}

// Helper Parsing
function cleanAndParseJSON(text: string) {
    try {
        let cleaned = text.replace(/```json/g, '').replace(/```/g, '').trim();
        const firstOpen = cleaned.indexOf('{');
        const lastClose = cleaned.lastIndexOf('}');
        if (firstOpen !== -1 && lastClose !== -1) cleaned = cleaned.substring(firstOpen, lastClose + 1);
        return JSON.parse(cleaned);
    } catch (error) { throw new Error("Formato risposta non valido"); }
}

export async function POST(req: Request) {
  console.log("🔵 API ANALYZE BRAND CHIAMATA (Via Gateway)");

  try {
    const { websiteUrl, imageUrls } = await req.json();
    
    let websiteText = "";
    
    // 1. DEEP CRAWLING LOGIC (Invariata)
    if (websiteUrl) {
        try {
            console.log(`🕷️ Deep Scraping: ${websiteUrl}`);
            const res = await fetch(websiteUrl);
            const html = await res.text();
            const $ = cheerio.load(html);
            
            // Testo Home
            let combinedText = "HOMEPAGE:\n" + $('body').text().replace(/\s+/g, ' ').trim().substring(0, 5000);

            // Trova link interni interessanti
            const relevantLinks = new Set<string>();
            const keywords = ['chi-siamo', 'about', 'storia', 'mission', 'servizi', 'services', 'prodotti', 'products', 'valori'];
            const baseUrlObj = new URL(websiteUrl);

            $('a').each((_, el) => {
                const href = $(el).attr('href');
                if (!href) return;
                try {
                    const fullUrl = new URL(href, websiteUrl).toString();
                    if (fullUrl.includes(baseUrlObj.hostname) && keywords.some(k => fullUrl.toLowerCase().includes(k))) {
                        relevantLinks.add(fullUrl);
                    }
                } catch(e) {}
            });

            // Scarica max 3 pagine extra
            const linksToVisit = Array.from(relevantLinks).slice(0, 3);
            for (const link of linksToVisit) {
                console.log(`   📄 Fetching: ${link}`);
                const subText = await fetchAndClean(link);
                if (subText) combinedText += `\n\nPAGINA ${link}:\n${subText.substring(0, 5000)}`;
            }

            websiteText = combinedText.substring(0, 25000); 
            
        } catch (e) { console.warn("Scraping error:", e); }
    }

    // 2. PREPARAZIONE MESSAGGIO MULTIMODALE PER ORCHESTRATOR
    const userMessageParts: any[] = [];

    // A. Testo del Prompt (con i dati del sito)
    const promptText = `
      Sei un Brand Strategist Senior. Analizza questo brand in profondità.
      
      FONTI:
      - Testo Sito Web (Home + Pagine interne): "${websiteText.substring(0, 5000)}..." (Troncato se troppo lungo)
      - Screenshot Social (Vedi immagini allegate).

      COMPILA IL BRAND KIT (JSON):
      {
        "tone_of_voice": "Descrivi l'atteggiamento e lo stile verbale.",
        "target_audience": "Chi è il cliente ideale? (Dati demografici e psicografici)",
        "visual_style": "Direttive per il fotografo/grafico (Palette, Luci, Mood).",
        "color_palette": ["#HEX..."], 
        "product_info": "Elenco prodotti chiave e USP estratti dal sito.",
        "golden_samples": ["Scrivi 2-3 esempi di copy ideali per questo brand"],
        "negative_rules": ["Cosa NON fare (es. vietato humor, vietato colori fluo)"]
      }
    `;
    userMessageParts.push({ text: promptText });

    // B. Immagini (Screenshot)
    if (imageUrls && imageUrls.length > 0) {
        for (const url of imageUrls) {
            try {
                const imgRes = await fetch(url);
                const buffer = Buffer.from(await imgRes.arrayBuffer());
                userMessageParts.push({
                    inlineData: { 
                        data: buffer.toString('base64'), 
                        mimeType: imgRes.headers.get('content-type') || 'image/jpeg' 
                    }
                });
            } catch (e) { console.warn("Skip image:", url); }
        }
    }

    // 3. CHIAMATA AI VIA GATEWAY
    const textResponse = await AIOrchestrator.execute({
        task: 'ANALYZER', // Ruolo dedicato per analisi dati
        systemInstruction: "Sei un esperto di branding e analisi di mercato. Rispondi solo in JSON.",
        userMessage: userMessageParts, // Passiamo l'array misto (testo + immagini)
        jsonMode: true
    });

    const jsonResponse = cleanAndParseJSON(textResponse);

    return NextResponse.json({ success: true, data: jsonResponse });

  } catch (error: any) {
    console.error("Brand Analysis Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}