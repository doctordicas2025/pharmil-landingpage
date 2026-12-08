"use client";

import { useCallback, useEffect, useRef } from "react";

import { idDaSessaoDoQuiz, type OrigemMedicaoQuiz } from "@/lib/funnel/quiz-sessao";

const API_MEDICAO = "/api/quiz/medicao";

export function useQuizMedicao(origem: OrigemMedicaoQuiz) {
  const sessao = useRef<{ id: string; origem: OrigemMedicaoQuiz } | null>(null);

  const registrar = useCallback((etapa: number) => {
    try {
      if (sessao.current?.origem !== origem) {
        const id = idDaSessaoDoQuiz({
          getItem: (chave) => window.sessionStorage.getItem(chave),
          setItem: (chave, valor) => window.sessionStorage.setItem(chave, valor),
        }, origem);
        sessao.current = { id, origem };
      }
      const corpo = JSON.stringify({ sessionId: sessao.current.id, etapa });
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
  }, [origem]);

  useEffect(() => {
    function registrarQuandoVisivel() {
      if (document.visibilityState !== "visible") return;
      registrar(0);
      document.removeEventListener("visibilitychange", registrarQuandoVisivel);
    }

    document.addEventListener("visibilitychange", registrarQuandoVisivel);
    registrarQuandoVisivel();
    return () => document.removeEventListener("visibilitychange", registrarQuandoVisivel);
  }, [registrar]);

  return registrar;
}
