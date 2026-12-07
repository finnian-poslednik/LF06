import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { queryClient } from "@/lib/api";
import { RolleProvider } from "@/lib/rolle";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import App from "./App.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider attribute="class" forcedTheme="light" defaultTheme="light" enableSystem={false}>
      <QueryClientProvider client={queryClient}>
        <RolleProvider>
          <BrowserRouter>
            <TooltipProvider delayDuration={200}>
              <App />
              <Toaster richColors position="bottom-right" />
            </TooltipProvider>
          </BrowserRouter>
        </RolleProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>
);
