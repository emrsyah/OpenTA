"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldHint,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { authClient } from "@/lib/auth/client";

// Must match /api/feedback.
const MIN_MESSAGE_LENGTH = 10;
const MAX_MESSAGE_LENGTH = 2000;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Feedback form. Controlled: the sidebar's user menu (or sign-in area) opens it. */
export function FeedbackDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const pathname = usePathname();
  const { data: session } = authClient.useSession();
  const isAuthenticated = !!session?.user;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState({ message: false, email: false });

  const trimmed = message.trim();
  const messageError =
    trimmed.length < MIN_MESSAGE_LENGTH
      ? `Tulis minimal ${MIN_MESSAGE_LENGTH} karakter.`
      : trimmed.length > MAX_MESSAGE_LENGTH
        ? `Maksimal ${MAX_MESSAGE_LENGTH.toLocaleString("id-ID")} karakter.`
        : null;
  const emailError =
    !isAuthenticated && email.trim() && !EMAIL_REGEX.test(email.trim())
      ? "Format email belum benar."
      : null;

  const reset = () => {
    setMessage("");
    setEmail("");
    setTouched({ message: false, email: false });
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ message: true, email: true });
    if (messageError || emailError) return;

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          email: isAuthenticated ? undefined : email.trim() || undefined,
          path: pathname,
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || String(response.status));
      }
      // The dialog closes, so the result is otherwise invisible: a toast is right here.
      toast.success("Masukan terkirim, terima kasih");
      handleOpenChange(false);
    } catch (error) {
      console.error("Error submitting feedback:", error);
      toast.error("Masukan gagal terkirim, coba lagi");
    } finally {
      setIsSubmitting(false);
    }
  };

  const showMessageError = touched.message && messageError;
  const showEmailError = touched.email && emailError;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>Kirim masukan</DialogTitle>
            <DialogDescription>
              Ceritakan yang membingungkan, rusak, atau yang ingin kamu lihat di
              OpenTA.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-4">
            {!isAuthenticated && (
              <Field>
                <FieldLabel htmlFor="feedback-email" optional>
                  Email
                </FieldLabel>
                <Input
                  id="feedback-email"
                  type="email"
                  autoComplete="email"
                  placeholder="Kalau mau kami balas"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                  aria-invalid={showEmailError ? true : undefined}
                  aria-describedby={
                    showEmailError ? "feedback-email-error" : undefined
                  }
                />
                {showEmailError && (
                  <FieldError id="feedback-email-error">
                    {emailError}
                  </FieldError>
                )}
              </Field>
            )}
            <Field>
              <FieldLabel htmlFor="feedback-message">Pesan</FieldLabel>
              <Textarea
                id="feedback-message"
                placeholder="Misalnya: filter tahun tidak ikut tersimpan saat pindah halaman"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, message: true }))}
                maxLength={MAX_MESSAGE_LENGTH + 100}
                autoFocus
                aria-invalid={showMessageError ? true : undefined}
                aria-describedby="feedback-message-note"
              />
              {showMessageError ? (
                <FieldError id="feedback-message-note">
                  {messageError}
                </FieldError>
              ) : (
                <FieldHint id="feedback-message-note" className="tabular-nums">
                  {message.length.toLocaleString("id-ID")} /{" "}
                  {MAX_MESSAGE_LENGTH.toLocaleString("id-ID")}
                </FieldHint>
              )}
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => handleOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Spinner /> Mengirim…
                </>
              ) : (
                "Kirim masukan"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
