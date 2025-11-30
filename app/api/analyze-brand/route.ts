import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import * as cheerio from "cheerio";
import { URL } from "url";

// Helper per scaricare e pulire una pagina
async function fetchAndClean(url: string) {
    try {
        const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Compatible; AI-Bot)' } });
        if (!res.ok) return "";
        const html = await res.text();
        const $ = cheerio.load(html);
        // Rimuovi elementi inutili per risparmiare token
        $('script, style, noscript, iframe, svg, nav, footer, header, .cookie-banner').remove();
        return $('body').text().replace(/\s+/g, ' ').trim();
    } catch (e) { return ""; }
}

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) throw new Error("Manca GOOGLE_API_KEY");

    const { websiteUrl, imageUrls } = await req.json();
    const genAI = new GoogleGenerativeAI(apiKey);
    
    let websiteText = "";
    
    // 1. DEEP CRAWLING LOGIC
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

            websiteText = combinedText.substring(0, 25000); // Limite di sicurezza
            
        } catch (e) { console.warn("Scraping error:", e); }
    }

    // 2. PREPARAZIONE IMMAGINI
    const imageParts = [];
    if (imageUrls && imageUrls.length > 0) {
        for (const url of imageUrls) {
            try {
                const imgRes = await fetch(url);
                const buffer = Buffer.from(await imgRes.arrayBuffer());
                imageParts.push({
                    inlineData: { data: buffer.toString('base64'), mimeType: imgRes.headers.get('content-type') || 'image/jpeg' }
                });
            } catch (e) {}
        }
    }

    // 3. ANALISI AI
    const systemPrompt = `
      Sei un Brand Strategist Senior. Analizza questo brand in profondità.
      
      FONTI:
      - Testo Sito Web (Home + Pagine interne): "${websiteText.substring(0, 500)}..."
      - Screenshot Social (Vedi immagini).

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

    const model = genAI.getGenerativeModel({ 
        model: "gemini-2.0-flash-exp", 
        generationConfig: { responseMimeType: "application/json" }
    });

    const result = await model.generateContent([systemPrompt, ...imageParts]);
    const jsonResponse = JSON.parse(result.response.text());

    return NextResponse.json({ success: true, data: jsonResponse });

  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}