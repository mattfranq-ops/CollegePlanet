"use client";

import { useCallback, useEffect, useState } from "react";

export interface CaptchaValue {
  token: string;
  answer: string;
}

interface Props {
  /** Change this number to load a new question (each question works once). */
  refreshKey: number;
  value: CaptchaValue;
  onChange: (value: CaptchaValue) => void;
  error?: string;
}

/** The math CAPTCHA (Sprint 3): a question drawn as an image, a "New question" button and an answer box. */
export default function CaptchaField({ refreshKey, value, onChange, error }: Props) {
  const [image, setImage] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloads, setReloads] = useState(0);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await fetch("/api/captcha", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error);
      setImage(data.image);
      onChange({ token: data.token, answer: "" });
    } catch {
      setImage(null);
      setLoadError("We couldn't load the math question. Click New question to try again.");
    }
    // onChange is a state setter wrapper from the parent; reloading only when asked is intended.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshKey, reloads]);

  return (
    <fieldset className="captcha">
      <legend>Prove you&apos;re a person</legend>
      <div className="captcha-row">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="A math problem drawn as a picture. Solve it and type the answer." width={260} height={72} />
        ) : (
          <span className="captcha-placeholder">{loadError ?? "Loading question…"}</span>
        )}
        <button type="button" className="secondary small" onClick={() => setReloads((n) => n + 1)}>
          New question
        </button>
      </div>
      <label htmlFor="captchaAnswer">Answer to the math problem</label>
      <input
        id="captchaAnswer"
        name="captchaAnswer"
        inputMode="numeric"
        autoComplete="off"
        value={value.answer}
        onChange={(e) => onChange({ ...value, answer: e.target.value })}
        aria-invalid={Boolean(error)}
      />
      {error && <p className="field-error">{error}</p>}
    </fieldset>
  );
}
