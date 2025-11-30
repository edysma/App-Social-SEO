import { createClient } from "@supabase/supabase-js";
import { GoogleGenerativeAI } from "@google/generative-ai";
import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export type AITask = 'STRATEGIST' | 'COPYWRITER' | 'ANALYZER' | 'VISUAL' | 'VIDEO';

export interface AIRequest {
    task: AITask;
    systemInstruction: string;
    userMessage: string | any[]; 
    jsonMode?: boolean;
}

export class AIOrchestrator {
    
    static async execute(request: AIRequest): Promise<string> {
        // 1. Recupera Routing dal DB
        const { data: route, error } = await supabase
            .from('ai_routing')
            .select(`*, primary_model: ai_models!primary_model_id (*, provider: ai_providers(*)), fallback_model: ai_models!fallback_model_id (*, provider: ai_providers(*))`)
            .eq('task_name', request.task)
            .single();

        if (error || !route) {
            // Fallback di emergenza su Google se il DB fallisce
            console.warn("Routing DB error, using fallback Google");
            return this.callProvider({ id: 'gemini-2.0-flash-exp', provider: { id: 'google', api_key_encrypted: process.env.GOOGLE_API_KEY } }, request, 0.7);
        }

        // 2. Tenta Primario
        try {
            return await this.callProvider(route.primary_model, request, route.temperature);
        } catch (error: any) {
            console.warn(`⚠️ Primario (${route.primary_model.id}) fallito: ${error.message}`);
            if (route.fallback_model) {
                console.log(`🔄 Switch to Fallback: ${route.fallback_model.id}`);
                return await this.callProvider(route.fallback_model, request, route.temperature);
            }
            throw error;
        }
    }

    private static async callProvider(modelConfig: any, request: AIRequest, temperature: number): Promise<string> {
        const providerId = modelConfig.provider.id;
        const modelId = modelConfig.id;
        
        // Recupero API Key (Dal DB o Env come fallback)
        // NOTA: In produzione usare un sistema di decriptazione sicuro lato server
        let apiKey = modelConfig.provider.api_key_encrypted;
        
        // Fallback su variabili d'ambiente locali se il DB è vuoto (utile per sviluppo)
        if (!apiKey) {
            if (providerId === 'google') apiKey = process.env.GOOGLE_API_KEY;
            if (providerId === 'openai') apiKey = process.env.OPENAI_API_KEY;
            if (providerId === 'anthropic') apiKey = process.env.ANTHROPIC_API_KEY;
        }

        if (!apiKey) throw new Error(`API Key mancante per ${providerId}`);

        // --- GOOGLE ADAPTER ---
        if (providerId === 'google') {
            const genAI = new GoogleGenerativeAI(apiKey);
            const model = genAI.getGenerativeModel({ 
                model: modelId,
                systemInstruction: { role: 'system', parts: [{ text: request.systemInstruction }] },
                generationConfig: { temperature, responseMimeType: request.jsonMode ? "application/json" : "text/plain" }
            });

            let contentParts: any[] = [];
            if (typeof request.userMessage === 'string') contentParts = [{ text: request.userMessage }];
            else contentParts = request.userMessage; // Array Google-ready

            const result = await model.generateContent({ contents: [{ role: 'user', parts: contentParts }] });
            return result.response.text();
        }

        // --- OPENAI ADAPTER ---
        if (providerId === 'openai') {
            const openai = new OpenAI({ apiKey });
            
            // Conversione messaggio (Gestione immagini base64)
            let userContent: any = request.userMessage;
            if (Array.isArray(request.userMessage)) {
                // Mappa formato Google (inlineData) a OpenAI (image_url)
                userContent = request.userMessage.map((part: any) => {
                    if (part.text) return { type: "text", text: part.text };
                    if (part.inlineData) return { type: "image_url", image_url: { url: `data:${part.inlineData.mimeType};base64,${part.inlineData.data}` } };
                    return part;
                });
            }

            const response = await openai.chat.completions.create({
                model: modelId,
                messages: [
                    { role: "system", content: request.systemInstruction },
                    { role: "user", content: userContent }
                ],
                temperature: temperature,
                response_format: request.jsonMode ? { type: "json_object" } : undefined
            });

            return response.choices[0].message.content || "";
        }

        // --- ANTHROPIC ADAPTER ---
        if (providerId === 'anthropic') {
            const anthropic = new Anthropic({ apiKey });

            // Conversione messaggio per Claude
            let userContent: any = request.userMessage;
            if (Array.isArray(request.userMessage)) {
                userContent = request.userMessage.map((part: any) => {
                    if (part.text) return { type: "text", text: part.text };
                    if (part.inlineData) return { type: "image", source: { type: "base64", media_type: part.inlineData.mimeType, data: part.inlineData.data } };
                    return part;
                });
            } else {
                userContent = [{ type: "text", text: request.userMessage }];
            }
            
            // Claude supporta System Prompt come parametro top-level
            const response = await anthropic.messages.create({
                model: modelId,
                max_tokens: 4096,
                temperature: temperature,
                system: request.systemInstruction,
                messages: [{ role: "user", content: userContent }]
            });

            // Estrarre testo dalla risposta di Claude (che è un array di blocchi)
            if (response.content[0].type === 'text') {
                 return response.content[0].text;
            }
            return "";
        }

        throw new Error(`Provider ${providerId} non supportato`);
    }
}