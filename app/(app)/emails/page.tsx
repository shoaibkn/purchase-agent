import { EmailClient } from "@/components/email-client";

export default function EmailsPage() {
  return (
    <div className="h-full p-2">
      <EmailClient folder="inbox" />
    </div>
  );
}
