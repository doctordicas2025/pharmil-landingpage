"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { Button, Card, CardBody } from "@/design-system";
import {
  buildWhatsAppQuizHref,
  WHATSAPP_QUIZ_STEPS,
  type WhatsAppQuizAnswers,
} from "@/lib/funnel/whatsapp-quiz";

import type { OrigemMedicaoQuiz } from "@/lib/funnel/quiz-sessao";

import { ArrowRightIcon } from "./FunnelIcons";
import { useQuizMedicao } from "./useQuizMedicao";

interface QuizAvaliacaoClientProps {
  whatsappUrl: string;
  fromMetaAd: boolean;
  origemDaMedicao: OrigemMedicaoQuiz;
}

export function QuizAvaliacaoClient({ whatsappUrl, fromMetaAd, origemDaMedicao }: QuizAvaliacaoClientProps) {
  const registrarEtapa = useQuizMedicao(origemDaMedicao);
  const [stageIndex, setStageIndex] = useState(0);
  const [answers, setAnswers] = useState<WhatsAppQuizAnswers>({});
  const heading = useRef<HTMLHeadingElement>(null);
  const previousStage = useRef(0);
  const totalStages = WHATSAPP_QUIZ_STEPS.length;
  const currentStep = WHATSAPP_QUIZ_STEPS[stageIndex];
  const progressPercent = Math.round(((stageIndex + 1) / totalStages) * 100);
  const lastStep = stageIndex === totalStages - 1;

  useEffect(() => {
    if (stageIndex !== previousStage.current) {
      previousStage.current = stageIndex;
      heading.current?.focus({ preventScroll: true });
    }
  }, [stageIndex]);

  return (
    <Card>
      <div className="funnel-progress">
        <div className="funnel-progress__meta">
          <div className="funnel-progress__label">
            <span className="funnel-dots" aria-hidden="true">
              {WHATSAPP_QUIZ_STEPS.map((step, index) => (
                <i
                  className={index < stageIndex ? "is-done" : index === stageIndex ? "is-current" : ""}
                  key={step.id}
                />
              ))}
            </span>
            <span>Pergunta {stageIndex + 1} de {totalStages}</span>
          </div>
        </div>
        <div
          aria-label="Progresso do quiz"
          aria-valuemax={100}
          aria-valuemin={0}
          aria-valuenow={progressPercent}
          className="funnel-progress__track"
          role="progressbar"
        >
          <div className="funnel-progress__bar" style={{ width: progressPercent + "%" }} />
        </div>
      </div>

      <CardBody>
        <div className="funnel-card__body">
          <div className="funnel-step-enter" key={currentStep.id}>
            <Image
              alt=""
              className="funnel-step__art"
              fetchPriority={stageIndex === 0 ? "high" : "auto"}
              height={422}
              loading="eager"
              sizes="(max-width: 42rem) calc(100vw - 5rem), 37rem"
              src={`/images/avaliacao/${currentStep.id}.webp`}
              width={1120}
            />
            <h1 className="funnel-card__title" id="quiz-pergunta" ref={heading} tabIndex={-1}>
              {currentStep.title}
            </h1>
            <p className="funnel-card__subtitle" id="quiz-instrucao">
              {currentStep.description}
            </p>

            <div aria-describedby="quiz-instrucao" aria-labelledby="quiz-pergunta" className="funnel-options" role="group">
              {currentStep.options.map((option, index) => {
                const selected = answers[currentStep.id] === option.value;
                const className = selected ? "funnel-option is-selected" : "funnel-option";
                const style = { animationDelay: index * 45 + "ms" };
                const content = (
                  <>
                    <span className="funnel-option__label">{option.label}</span>
                    <span aria-hidden="true" className="funnel-option__arrow">
                      <ArrowRightIcon size={17} strokeWidth={2.5} />
                    </span>
                  </>
                );
                if (lastStep) {
                  const href = buildWhatsAppQuizHref(
                    whatsappUrl,
                    { ...answers, momento: option.value },
                    fromMetaAd,
                  );
                  return (
                    <a aria-describedby="quiz-instrucao" className={className}
                      href={href ?? undefined} key={option.value} onClick={href ? () => registrarEtapa(3) : undefined}
                      rel="noreferrer" style={style}>
                      {content}
                    </a>
                  );
                }

                return (
                  <button aria-pressed={selected} className={className} key={option.value}
                    onClick={() => {
                      setAnswers((previous) => ({ ...previous, [currentStep.id]: option.value }));
                      setStageIndex(stageIndex + 1);
                      registrarEtapa(stageIndex + 1);
                    }}
                    style={style} type="button">
                    {content}
                  </button>
                );
              })}
            </div>

            {stageIndex > 0 ? (
              <div className="funnel-back">
                <Button onClick={() => setStageIndex(stageIndex - 1)} size="sm" variant="secondary">
                  Voltar
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
