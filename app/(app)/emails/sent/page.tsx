import { EmailClient } from "@/components/email-client";

export default function SentPage() {
  return (
    <div className="h-full p-2">
      <EmailClient folder="sent" />
    </div>
  );
}
