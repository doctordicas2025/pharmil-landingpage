"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { Button, Card, CardBody } from "@/design-system";
import type { VarianteDoQuiz } from "@/lib/funnel/quiz-medicao-servidor";
import { buildWhatsAppQuizHref, WHATSAPP_QUIZ_STEPS, type WhatsAppQuizAnswers } from "@/lib/funnel/whatsapp-quiz";

import { ArrowRightIcon } from "./FunnelIcons";
import { QuizWhatsAppStep } from "./QuizWhatsAppStep";
import { useQuizMedicao } from "./useQuizMedicao";

interface QuizAvaliacaoClientProps {
  whatsappUrl: string;
  fromMetaAd: boolean;
  medicaoAtiva: boolean;
  variante: VarianteDoQuiz;
  gancho: string | null;
}

export function QuizAvaliacaoClient({ whatsappUrl, fromMetaAd, medicaoAtiva, variante, gancho }: QuizAvaliacaoClientProps) {
  const registrarEtapa = useQuizMedicao(medicaoAtiva, variante);
  const [stageIndex, setStageIndex] = useState(0);
  const [answers, setAnswers] = useState<WhatsAppQuizAnswers>({});
  const [telefone, setTelefone] = useState("");
  const [contatoSalvo, setContatoSalvo] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousScreen = useRef<string>("objetivo");
  const totalStages = WHATSAPP_QUIZ_STEPS.length;
  const currentStep = WHATSAPP_QUIZ_STEPS[stageIndex];
  const concluido = currentStep.id === "momento" && Boolean(answers.momento);
  const screen = concluido ? "concluido" : currentStep.id;
  const progressPercent = Math.round((stageIndex + 1) / totalStages * 100);
  const href = buildWhatsAppQuizHref(whatsappUrl, answers, fromMetaAd) ?? whatsappUrl;

  useEffect(() => {
    if (screen !== previousScreen.current) {
      previousScreen.current = screen;
      heading.current?.focus();
    }
  }, [screen]);

  return (
    <Card>
      <div className="funnel-progress">
        <div className="funnel-progress__meta">
          <div className="funnel-progress__label">
            <span className="funnel-dots" aria-hidden="true">
              {WHATSAPP_QUIZ_STEPS.map((step, index) => (
                <i className={concluido || index < stageIndex ? "is-done" : index === stageIndex ? "is-current" : ""} key={step.id} />
              ))}
            </span>
            <span>Pergunta {stageIndex + 1} de {totalStages}</span>
          </div>
        </div>
        <div aria-label="Progresso do quiz" aria-valuemax={100} aria-valuemin={0} aria-valuenow={progressPercent}
          className="funnel-progress__track" role="progressbar">
          <div className="funnel-progress__bar" style={{ width: progressPercent + "%" }} />
        </div>
      </div>

      <CardBody>
        <div className="funnel-card__body">
          <div className="funnel-step-enter" key={screen}>
            {currentStep.id !== "whatsapp" && !concluido ? (
              <Image alt="" className="funnel-step__art" fetchPriority={stageIndex === 0 ? "high" : "auto"}
                height={422} loading="eager" sizes="(max-width: 42rem) calc(100vw - 5rem), 37rem"
                src={"/images/avaliacao/" + currentStep.id + ".webp"} width={1120} />
            ) : null}
            <h1 className="funnel-card__title" id="quiz-pergunta" ref={heading} tabIndex={-1}>
              {concluido ? "Quiz concluído" : currentStep.id === "objetivo" && gancho ? gancho : currentStep.title}
            </h1>

            {currentStep.id === "objetivo" && gancho ? (
              <p className="funnel-card__subtitle" id="quiz-objetivo">Qual é seu objetivo agora?</p>
            ) : null}

            {currentStep.id === "whatsapp" ? (
              <QuizWhatsAppStep ativo={medicaoAtiva} variante={variante} salvo={contatoSalvo} whatsappHref={href}
                telefone={telefone} onTelefoneChange={setTelefone}
                onBack={() => setStageIndex(0)}
                onConfirmado={() => {
                  if (!contatoSalvo) registrarEtapa(2);
                  setContatoSalvo(true);
                  setTelefone("");
                  setStageIndex(2);
                }} />
            ) : concluido ? (
              <div className="funnel-quiz-contato">
                <p className="funnel-card__subtitle">Seu WhatsApp ficou registrado. Se quiser falar agora, a conversa está logo aqui.</p>
                <Button block href={href} onClick={() => registrarEtapa(3)} rel="noreferrer">
                  Abrir conversa no WhatsApp
                </Button>
                <Button onClick={() => setAnswers(previous => ({ ...previous, momento: undefined }))} size="sm" variant="secondary">
                  Voltar à última pergunta
                </Button>
              </div>
            ) : (
              <>
                <div aria-labelledby={currentStep.id === "objetivo" && gancho ? "quiz-objetivo" : "quiz-pergunta"}
                  className="funnel-options" role="group">
                  {currentStep.options.map((option, index) => (
                    <button aria-pressed={answers[currentStep.id] === option.value}
                      className={answers[currentStep.id] === option.value ? "funnel-option is-selected" : "funnel-option"}
                      key={option.value} style={{ animationDelay: index * 45 + "ms" }} type="button"
                      onClick={() => {
                        setAnswers(previous => ({ ...previous, [currentStep.id]: option.value }));
                        if (currentStep.id === "objetivo") {
                          setStageIndex(1);
                          registrarEtapa(1);
                        }
                      }}>
                      <span className="funnel-option__label">{option.label}</span>
                      <span aria-hidden="true" className="funnel-option__arrow">
                        <ArrowRightIcon size={17} strokeWidth={2.5} />
                      </span>
                    </button>
                  ))}
                </div>
                {stageIndex > 0 ? (
                  <div className="funnel-back">
                    <Button onClick={() => setStageIndex(stageIndex - 1)} size="sm" variant="secondary">
                      Voltar
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
