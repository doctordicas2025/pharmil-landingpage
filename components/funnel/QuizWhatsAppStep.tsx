"use client";

import { useRef, useState, type FormEvent } from "react";

import { Button, Field } from "@/design-system";
import type { VarianteDoQuiz } from "@/lib/funnel/quiz-medicao-servidor";
import { normalizarWhatsAppDoQuiz } from "@/lib/funnel/whatsapp-quiz";

interface QuizWhatsAppStepProps {
  ativo: boolean;
  variante: VarianteDoQuiz;
  salvo: boolean;
  telefone: string;
  whatsappHref: string;
  onTelefoneChange: (telefone: string) => void;
  onConfirmado: () => void;
  onBack: () => void;
}

const ERRO_ENVIO = "Não conseguimos registrar o número agora. Tente novamente ou abra a conversa no WhatsApp.";

export function QuizWhatsAppStep({
  ativo, variante, salvo, telefone, whatsappHref, onTelefoneChange, onConfirmado, onBack,
}: QuizWhatsAppStepProps) {
  const [erroCampo, setErroCampo] = useState<string>();
  const [erroEnvio, setErroEnvio] = useState<string>();
  const [enviando, setEnviando] = useState(false);
  const ocupado = useRef(false);

  async function registrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (ocupado.current || !ativo || salvo) return;

    const numero = normalizarWhatsAppDoQuiz(telefone);
    if (!numero) {
      setErroCampo("Informe um WhatsApp com DDD.");
      const campo = event.currentTarget.elements.namedItem("telefone");
      if (campo instanceof HTMLInputElement) campo.focus();
      return;
    }

    ocupado.current = true;
    setEnviando(true);
    setErroEnvio(undefined);
    try {
      const resposta = await fetch("/api/quiz/contato?variante=" + variante, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ telefone: numero, consentimento: true }),
        keepalive: true,
      });
      if (resposta.status === 204) {
        onConfirmado();
      } else if (resposta.status === 400) {
        setErroCampo("Confira o DDD e informe seu número de WhatsApp.");
      } else if (resposta.status === 403) {
        setErroEnvio("Sua sessão expirou. Atualize a página ou abra a conversa no WhatsApp.");
      } else if (resposta.status === 409) {
        setErroEnvio("Já temos um número nesta avaliação. Você pode chamar a Pharmil pelo WhatsApp.");
      } else if (resposta.status === 429) {
        setErroEnvio("Foram muitas tentativas. Aguarde alguns minutos ou abra a conversa no WhatsApp.");
      } else {
        setErroEnvio(ERRO_ENVIO);
      }
    } catch {
      setErroEnvio(ERRO_ENVIO);
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  return (
    <div className="funnel-quiz-contato">
      {salvo ? (
        <>
          <p className="funnel-card__subtitle">Seu WhatsApp já está registrado nesta avaliação.</p>
          <Button block onClick={onConfirmado}>Continuar</Button>
        </>
      ) : ativo ? (
        <form className="funnel-quiz-contato__form" noValidate onSubmit={registrar}>
          <Field autoComplete="tel" disabled={enviando} error={erroCampo} inputMode="tel"
            label="Seu WhatsApp com DDD" maxLength={40} name="telefone"
            onChange={(event) => {
              onTelefoneChange(event.target.value);
              setErroCampo(undefined);
            }}
            placeholder="(11) 91234-5678" required type="tel" value={telefone} />
          <p className="funnel-quiz-contato__consentimento" id="quiz-consentimento">
            Ao tocar no botão, você autoriza a Pharmil a mandar uma mensagem sobre este quiz.
          </p>
          <Button aria-describedby="quiz-consentimento" block disabled={enviando} type="submit">
            {enviando ? "Registrando seu WhatsApp…" : "Receber mensagem no WhatsApp"}
          </Button>
          {erroEnvio ? <p className="funnel-quiz-contato__erro" role="alert">{erroEnvio}</p> : null}
        </form>
      ) : (
        <p className="funnel-card__subtitle">Você pode conversar com a Pharmil diretamente pelo WhatsApp.</p>
      )}
      <p className="funnel-secondary-link">
        <a href={whatsappHref} rel="noreferrer">Prefiro abrir a conversa no WhatsApp</a>
      </p>
      <div className="funnel-back">
        <Button disabled={enviando} onClick={onBack} size="sm" variant="secondary">Voltar</Button>
      </div>
    </div>
  );
}
