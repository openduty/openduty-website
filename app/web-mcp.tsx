"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

type Tool = {
  name: string;
  description: string;
  inputSchema: object;
  execute: (
    input: Record<string, unknown>,
    options?: { signal?: AbortSignal },
  ) => Promise<string>;
};

type Registry = {
  registerTool(
    tool: Tool & { naturalLanguageProperties?: object },
    options: { signal: AbortSignal },
  ): Promise<void> | void;
};

const destinations = {
  home: "/",
  features: "/features",
  pricing: "/#pricing",
  "self-host": "/#self-host",
};

export function WebMcp() {
  const router = useRouter();

  useEffect(() => {
    const context = [
      (document as Document & { modelContext?: Registry }).modelContext,
      (navigator as Navigator & { modelContext?: Registry }).modelContext,
    ].find((candidate) => typeof candidate?.registerTool === "function");
    const registry =
      context ?? (window as Window & { toolManager?: Registry }).toolManager;
    if (typeof registry?.registerTool !== "function") return;

    const controller = new AbortController();
    const { signal } = controller;
    const tools: Tool[] = [
      {
        name: "search_openduty",
        description:
          "Search public OpenDuty pages for features, pricing and setup guidance. Returns matching sections and links in Markdown.",
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Keywords or a question about OpenDuty",
              minLength: 1,
              maxLength: 256,
            },
          },
          required: ["query"],
          additionalProperties: false,
        },
        async execute({ query }, options) {
          if (typeof query !== "string" || !query.trim() || query.length > 256)
            throw new Error("Provide a search query of 1–256 characters.");
          const params = new URLSearchParams({ q: query.trim() });
          const response = await fetch(`/.well-known/search?${params}`, {
            signal: options?.signal
              ? AbortSignal.any([signal, options.signal])
              : signal,
          });
          if (
            !response.ok ||
            !response.headers.get("content-type")?.startsWith("text/markdown")
          )
            throw new Error("OpenDuty search is unavailable.");
          return response.text();
        },
      },
      {
        name: "open_openduty_section",
        description:
          "Navigate this tab to the OpenDuty homepage, features, pricing or self-hosting instructions.",
        inputSchema: {
          type: "object",
          properties: {
            section: { type: "string", enum: Object.keys(destinations) },
          },
          required: ["section"],
          additionalProperties: false,
        },
        async execute({ section }) {
          if (
            typeof section !== "string" ||
            !Object.hasOwn(destinations, section)
          )
            throw new Error("Unknown OpenDuty section.");
          const path = destinations[section as keyof typeof destinations];
          router.push(path);
          return new URL(path, location.origin).href;
        },
      },
    ];

    const register = async (tool: Tool) => {
      try {
        // The newer ToolManager draft groups the schema and description.
        const definition = context
          ? tool
          : {
              ...tool,
              naturalLanguageProperties: {
                description: tool.description,
                inputSchema: tool.inputSchema,
                outputSchema: { type: "string" },
              },
            };
        await registry.registerTool(definition, { signal });
      } catch (error) {
        if (!signal.aborted)
          console.warn("WebMCP registration failed", tool.name, error);
      }
    };

    for (const tool of tools) void register(tool);
    return () => controller.abort();
  }, [router]);

  return null;
}
