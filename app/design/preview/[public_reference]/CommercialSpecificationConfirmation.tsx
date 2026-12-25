"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";

import styles from "./preview.module.css";
import { useI18n } from '../../../../lib/i18n/client';
import type { Dictionary } from '../../../../lib/i18n/dictionaries';

type CommercialSpecificationInputField = Readonly<{
  key: string;
  labelZh?: string;
  readOnly?: boolean;
  label: string;
  value: string;
  maxLength: number;
  multiline: boolean;
  required: boolean;
}>;

export default function CommercialSpecificationConfirmation({
  confirmationBinding,
  items,
  publicReference,
}: {
  confirmationBinding: string;
  items: CommercialSpecificationInputField[];
  publicReference: string;
}) {
  const { dictionary, locale } = useI18n();
  const copy = dictionary.commercialSpecification;
  const [specification, setSpecification] = useState<Record<string, string>>(
    () => Object.fromEntries(items.map((item) => [item.key, item.value])),
  );
  const [state, setState] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("submitting");
    setMessage("");
    try {
      const response = await fetch(
        `/api/commercial-specification-confirmation/${encodeURIComponent(publicReference)}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            binding: confirmationBinding,
            specification,
          }),
        },
      );
      const result = (await response.json()) as { message?: unknown };
      if (!response.ok) {
        throw new Error(
          locale !== 'zh-TW' && typeof result.message === "string"
            ? result.message
            : copy.cs001,
        );
      }
      setState("success");
      setMessage(
        copy.cs002,
      );
    } catch (error) {
      setState("error");
      setMessage(
        error instanceof Error
          ? error.message
          : copy.cs003,
      );
    }
  }

  return (
    <section className={styles.specificationCard} aria-labelledby="commercial-specification-heading">
      <p className={styles.confirmationEyebrow}>{copy.cs004}</p>
      <h2 id="commercial-specification-heading">{copy.cs005}</h2>
      <p>
        {copy.cs006}</p>
      {items.some(item=>item.key.startsWith("intake_")) && <p>{locale==="zh-TW"?"原始設計與最終規格分開保存。材質、佩戴尺寸、寶石規格與結構尚待確認時，不會產生正式報價。":"Original design intent and final specifications are saved separately. Unconfirmed material, size, stone or structural details prevent a binding quotation."}</p>}
      <form className={styles.specificationForm} onSubmit={confirm}>
        <div className={styles.specificationList}>
          {items.map((item) => {
            const fieldId = `commercial-specification-${item.key}`;
            const sharedProps = {
              id: fieldId,
              maxLength: item.maxLength,
              name: item.key,
              onChange: (
                event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
              ) => setSpecification((current) => ({
                ...current,
                [item.key]: event.target.value,
              })),
              required: item.required,
              readOnly: item.readOnly,
              value: specification[item.key] ?? "",
            };
            return (
              <div key={item.key}>
                <label htmlFor={fieldId}>{(locale==="zh-TW"?item.labelZh:undefined) ?? copy.fieldLabels[item.key as keyof Dictionary['commercialSpecification']['fieldLabels']] ?? item.label}{item.readOnly ? (locale==="zh-TW"?"（原需求；若需改動請填下方備註）":" (original design; use note for changes)") : ""}</label>
                {item.readOnly ? (
                  <p id={fieldId} style={{margin:"0.5em 0",whiteSpace:"pre-wrap"}}>{locale==="zh-TW" ? (item.value==="Designer recommendation pending customer confirmation"?"由設計師建議，尚待客戶確認":item.value==="Not yet confirmed"?"尚未確認":item.value.replace(/^Confirmed at intake: /,"原需求已確認：")) : item.value}</p>
                ) : item.multiline ? (
                  <textarea {...sharedProps} rows={3} />
                ) : (
                  <input {...sharedProps} type="text" />
                )}
              </div>
            );
          })}
        </div>
        <p className={styles.specificationBoundary}>
          {copy.cs007}</p>
        {state === "success" ? (
          <p className={styles.confirmationSuccess} role="status">{message}</p>
        ) : (
          <>
            <button
              className={styles.confirmationButton}
              disabled={state === "submitting"}
              type="submit"
            >
              {state === "submitting"
                ? copy.cs008
                : copy.cs009}
            </button>
            {state === "error" ? (
              <p className={styles.confirmationError} role="alert">{message}</p>
            ) : null}
          </>
        )}
      </form>
    </section>
  );
}

