"use client";

import { useCallback, useEffect } from "react";

const API_MEDICAO = "/api/quiz/medicao";

export function useQuizMedicao(ativa: boolean) {
  const registrar = useCallback((etapa: number) => {
    if (!ativa) return;

    try {
      const corpo = JSON.stringify({ etapa });
      if (etapa === 3 && navigator.sendBeacon?.(API_MEDICAO, new Blob([corpo], { type: "application/json" }))) {
        return;
      }
      void fetch(API_MEDICAO, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: corpo,
        keepalive: true,
      }).catch(() => {});
    } catch {
      // A medição é independente da navegação e das respostas do quiz.
    }
  }, [ativa]);

  useEffect(() => {
    if (!ativa) return;

    function registrarQuandoVisivel() {
      if (document.visibilityState !== "visible") return;
      registrar(0);
      document.removeEventListener("visibilitychange", registrarQuandoVisivel);
    }

    document.addEventListener("visibilitychange", registrarQuandoVisivel);
    registrarQuandoVisivel();
    return () => document.removeEventListener("visibilitychange", registrarQuandoVisivel);
  }, [ativa, registrar]);

  return registrar;
}
