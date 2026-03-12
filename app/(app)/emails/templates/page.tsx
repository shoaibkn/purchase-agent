import { EmailClient } from "@/components/email-client";

export default function EmailTemplatesPage() {
  return (
    <div className="h-full p-2">
      <EmailClient folder="template" />
    </div>
  );
}
