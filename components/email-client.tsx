"use client";

import { useEffect, useMemo, useState } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertCircle,
  Mail,
  MailOpen,
  MailPlus,
  Reply,
  ReplyAll,
  Send,
  Star,
  X,
} from "lucide-react";

export type EmailActorType = "SUPPLIER" | "AGENT" | "PURCHASER";

type EmailFolder = "inbox" | "sent" | "template" | "draft";

type EmailMessage = {
  id: string;
  threadId: string;
  parentMessageId: string | null;
  fromActorType: EmailActorType;
  fromName: string;
  fromEmail: string;
  toActorType: EmailActorType;
  toName: string;
  toEmail: string;
  subject: string;
  body: string;
  read: boolean;
  starred: boolean;
  important: boolean;
  sentAt: string;
  recipients: Array<{
    id: string;
    actorType: EmailActorType;
    name: string;
    email: string;
  }>;
};

type EmailContact = {
  actorType: EmailActorType;
  name: string;
  email: string;
};

type EmailThreadSummary = {
  id: string;
  subject: string;
  lastMessageAt: string;
  unreadCount: number;
  latestMessage: EmailMessage | null;
};

type EmailThreadDetail = {
  id: string;
  subject: string;
  messages: EmailMessage[];
};

const actorProfiles: Record<EmailActorType, { name: string; email: string }> = {
  AGENT: {
    name: "Purchase Agent",
    email: "purchase+agent@company.com",
  },
  PURCHASER: {
    name: "John Purchaser",
    email: "purchase@company.com",
  },
  SUPPLIER: {
    name: "Supplier Contact",
    email: "supplier@example.com",
  },
};

const actorOptions: EmailActorType[] = ["AGENT", "PURCHASER", "SUPPLIER"];
const sharedFromAddresses = [
  "purchase@company.com",
  "purchase+agent@company.com",
];

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatTime(dateString: string) {
  return new Date(dateString).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function actorLabel(actorType: EmailActorType) {
  return actorProfiles[actorType].name;
}

export function EmailClient({ folder }: { folder: EmailFolder }) {
  const [threads, setThreads] = useState<EmailThreadSummary[]>([]);
  const [selectedThread, setSelectedThread] =
    useState<EmailThreadDetail | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isComposing, setIsComposing] = useState(false);
  const [viewAs, setViewAs] = useState<EmailActorType>("AGENT");
  const [senderType, setSenderType] = useState<EmailActorType>("AGENT");
  const [fromAddress, setFromAddress] = useState("purchase+agent@company.com");
  const [recipientType, setRecipientType] =
    useState<EmailActorType>("SUPPLIER");
  const [contacts, setContacts] = useState<EmailContact[]>([]);
  const [selectedContactKey, setSelectedContactKey] = useState("");
  const [composeRecipients, setComposeRecipients] = useState<EmailContact[]>(
    [],
  );
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [replyParentMessageId, setReplyParentMessageId] = useState<
    string | undefined
  >();
  const [replyThreadId, setReplyThreadId] = useState<string | undefined>();
  const [message, setMessage] = useState("");

  const selectedThreadMessages = useMemo(
    () => selectedThread?.messages ?? [],
    [selectedThread],
  );

  async function loadThreads(query?: string) {
    const params = new URLSearchParams({ folder, viewAs });

    if (query?.trim()) {
      params.set("search", query.trim());
    }

    const response = await fetch(`/api/emails/threads?${params.toString()}`, {
      cache: "no-store",
    });
    const data = await response.json();
    setThreads(data);
  }

  async function loadThreadDetail(threadId: string) {
    const response = await fetch(`/api/emails/threads/${threadId}`, {
      cache: "no-store",
    });
    const data = await response.json();

    setSelectedThread(data);
  }

  async function updateMessageFlags(
    messageId: string,
    flags: Partial<Pick<EmailMessage, "read" | "starred" | "important">>,
  ) {
    const response = await fetch(`/api/emails/messages/${messageId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(flags),
    });

    if (!response.ok) {
      return;
    }

    await loadThreads(searchQuery);
    if (selectedThread) {
      await loadThreadDetail(selectedThread.id);
    }
  }

  useEffect(() => {
    let cancelled = false;

    fetch(`/api/emails/threads?folder=${folder}&viewAs=${viewAs}`, {
      cache: "no-store",
    })
      .then((response) => response.json())
      .then((data) => {
        if (!cancelled) {
          setThreads(data);
          setSelectedThread(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [folder, viewAs]);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/emails/contacts", { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => {
        if (!cancelled) {
          setContacts(data);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  function addRecipientFromKey(key: string) {
    if (!key) return;
    const [actorType, email] = key.split("|");
    const contact = contacts.find(
      (item) =>
        item.actorType === actorType &&
        item.email.toLowerCase() === email.toLowerCase(),
    );

    if (!contact) return;

    const alreadyAdded = composeRecipients.some(
      (item) =>
        item.actorType === contact.actorType &&
        item.email.toLowerCase() === contact.email.toLowerCase(),
    );

    if (alreadyAdded) return;
    setComposeRecipients((prev) => [...prev, contact]);
  }

  function removeRecipient(email: string, actorType: EmailActorType) {
    setComposeRecipients((prev) =>
      prev.filter(
        (recipient) =>
          !(
            recipient.email.toLowerCase() === email.toLowerCase() &&
            recipient.actorType === actorType
          ),
      ),
    );
  }

  function resetCompose() {
    setIsComposing(false);
    setComposeRecipients([]);
    setSelectedContactKey("");
    setComposeSubject("");
    setComposeBody("");
    setReplyParentMessageId(undefined);
    setReplyThreadId(undefined);
  }

  function openNewEmail() {
    setMessage("");
    setSenderType(viewAs);
    setFromAddress(
      viewAs === "PURCHASER"
        ? "purchase@company.com"
        : "purchase+agent@company.com",
    );
    setRecipientType(viewAs === "SUPPLIER" ? "AGENT" : "SUPPLIER");
    setComposeRecipients([]);
    setIsComposing(true);
  }

  function openReply(targetMessage: EmailMessage, includeAll: boolean) {
    const toType = targetMessage.fromActorType;
    const defaultFromAddress =
      viewAs === "PURCHASER"
        ? "purchase@company.com"
        : "purchase+agent@company.com";
    const allReplyRecipients = [
      {
        actorType: targetMessage.fromActorType,
        name: targetMessage.fromName,
        email: targetMessage.fromEmail,
      },
      ...targetMessage.recipients.map((recipient) => ({
        actorType: recipient.actorType,
        name: recipient.name,
        email: recipient.email,
      })),
    ].filter((recipient, index, all) => {
      const isSelfAddress =
        recipient.email.toLowerCase() === defaultFromAddress.toLowerCase();
      if (isSelfAddress) return false;
      return (
        all.findIndex(
          (candidate) =>
            candidate.email.toLowerCase() === recipient.email.toLowerCase() &&
            candidate.actorType === recipient.actorType,
        ) === index
      );
    });

    setSenderType(viewAs);
    setFromAddress(defaultFromAddress);
    setRecipientType(toType);
    setComposeRecipients(
      includeAll
        ? allReplyRecipients
        : [
            {
              actorType: targetMessage.fromActorType,
              name: targetMessage.fromName,
              email: targetMessage.fromEmail,
            },
          ],
    );
    setComposeSubject(
      targetMessage.subject.startsWith("Re:")
        ? targetMessage.subject
        : `Re: ${targetMessage.subject}`,
    );
    setComposeBody(
      includeAll
        ? `\n\n--- Previous Message ---\nFrom: ${targetMessage.fromName} <${targetMessage.fromEmail}>\n${targetMessage.body}`
        : "",
    );
    setReplyParentMessageId(targetMessage.id);
    setReplyThreadId(targetMessage.threadId);
    setIsComposing(true);
  }

  async function handleSend() {
    setMessage("");

    if (composeRecipients.length === 0) {
      setMessage("Add at least one recipient.");
      return;
    }
    console.log(
      JSON.stringify({
        fromActorType: senderType,
        fromAddress,
        recipients: composeRecipients,
        subject: composeSubject,
        body: composeBody,
        threadId: replyThreadId,
        parentMessageId: replyParentMessageId,
      }),
    );
    const response = await fetch("/api/emails/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fromActorType: senderType,
        fromAddress,
        recipients: composeRecipients,
        subject: composeSubject,
        body: composeBody,
        threadId: replyThreadId,
        parentMessageId: replyParentMessageId,
      }),
    });

    if (!response.ok) {
      setMessage("Failed to send email.");
      return;
    }

    const data = await response.json();
    console.log(data);
    setMessage("Email saved and sent in mock inbox.");
    resetCompose();
    await loadThreads(searchQuery);

    if (data.threadId) {
      await loadThreadDetail(data.threadId);
    }
  }

  return (
    <div className="flex h-[calc(100vh-100px)] border rounded-lg overflow-hidden">
      <div className="w-96 flex flex-col border-r bg-card h-full">
        <div className="p-3 border-b space-y-2">
          <div className="flex gap-2">
            <Input
              placeholder="Search by thread subject..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="w-full h-9"
            />
            <Button
              size="icon"
              variant="outline"
              onClick={() => loadThreads(searchQuery)}
            >
              <Send className="h-4 w-4" />
            </Button>
            <Button size="icon" onClick={openNewEmail}>
              <MailPlus className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">View As</span>
            <Select
              value={viewAs}
              onValueChange={(value) => setViewAs(value as EmailActorType)}
            >
              <SelectTrigger className="h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {actorOptions.map((actorType) => (
                  <SelectItem key={actorType} value={actorType}>
                    {actorLabel(actorType)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {isComposing && (
            <div className="border-b p-4 bg-muted/30 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Compose Email</h3>
                <Button variant="ghost" size="icon" onClick={resetCompose}>
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="grid gap-2">
                <div className="grid grid-cols-2 gap-2">
                  <Select
                    value={senderType}
                    onValueChange={(value) =>
                      setSenderType(value as EmailActorType)
                    }
                  >
                    <SelectTrigger className="h-8">
                      <SelectValue placeholder="Send As" />
                    </SelectTrigger>
                    <SelectContent>
                      {actorOptions.map((actorType) => (
                        <SelectItem key={actorType} value={actorType}>
                          Send as {actorLabel(actorType)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={recipientType}
                    onValueChange={(value) =>
                      setRecipientType(value as EmailActorType)
                    }
                  >
                    <SelectTrigger className="h-8">
                      <SelectValue placeholder="Recipient Type" />
                    </SelectTrigger>
                    <SelectContent>
                      {actorOptions.map((actorType) => (
                        <SelectItem key={actorType} value={actorType}>
                          To {actorLabel(actorType)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <Select value={fromAddress} onValueChange={setFromAddress}>
                  <SelectTrigger className="h-8">
                    <SelectValue placeholder="From" />
                  </SelectTrigger>
                  <SelectContent>
                    {(senderType === "SUPPLIER"
                      ? ["supplier@example.com"]
                      : sharedFromAddresses
                    ).map((address) => (
                      <SelectItem key={address} value={address}>
                        {address}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <Select
                    value={selectedContactKey}
                    onValueChange={(value) => {
                      setSelectedContactKey(value);
                      addRecipientFromKey(value);
                    }}
                  >
                    <SelectTrigger className="h-8">
                      <SelectValue placeholder="To: choose existing contact" />
                    </SelectTrigger>
                    <SelectContent>
                      {contacts
                        .filter(
                          (contact) => contact.actorType === recipientType,
                        )
                        .map((contact) => {
                          const key = `${contact.actorType}|${contact.email}`;
                          return (
                            <SelectItem key={key} value={key}>
                              {contact.name} ({contact.email})
                            </SelectItem>
                          );
                        })}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => addRecipientFromKey(selectedContactKey)}
                  >
                    Add
                  </Button>
                </div>

                {composeRecipients.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {composeRecipients.map((recipient) => (
                      <Badge
                        key={`${recipient.actorType}:${recipient.email}`}
                        variant="secondary"
                        className="gap-2"
                      >
                        {recipient.name} ({recipient.email})
                        <button
                          type="button"
                          className="text-muted-foreground hover:text-foreground"
                          onClick={() =>
                            removeRecipient(
                              recipient.email,
                              recipient.actorType,
                            )
                          }
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                ) : null}

                <Input
                  placeholder="Subject"
                  value={composeSubject}
                  onChange={(event) => setComposeSubject(event.target.value)}
                  className="h-8"
                />

                <Textarea
                  placeholder="Write your message..."
                  value={composeBody}
                  onChange={(event) => setComposeBody(event.target.value)}
                  className="min-h-[110px] resize-none"
                />

                <div className="flex items-center justify-end gap-2">
                  {message ? (
                    <p className="text-xs text-muted-foreground mr-auto">
                      {message}
                    </p>
                  ) : null}
                  <Button size="sm" onClick={handleSend}>
                    <Send className="h-4 w-4" />
                    Send
                  </Button>
                </div>
              </div>
            </div>
          )}

          {threads.length === 0 && !isComposing ? (
            <div className="p-8 text-center text-muted-foreground">
              No threads in this folder.
            </div>
          ) : (
            threads.map((thread) => {
              const preview = thread.latestMessage;

              return (
                <div
                  key={thread.id}
                  onClick={() => {
                    loadThreadDetail(thread.id);
                    setIsComposing(false);
                  }}
                  className={`p-3 border-b cursor-pointer hover:bg-accent transition-colors ${
                    selectedThread?.id === thread.id ? "bg-accent" : ""
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <Avatar className="h-9 w-9">
                      <AvatarFallback className="text-xs">
                        {preview ? getInitials(preview.fromName) : "TH"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm truncate font-semibold">
                          {thread.subject}
                        </span>
                        <span className="text-xs text-muted-foreground shrink-0">
                          {formatTime(thread.lastMessageAt)}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        {preview
                          ? `${preview.fromName}: ${preview.body}`
                          : "No messages"}
                      </p>
                      <div className="mt-1 flex items-center gap-2">
                        {preview?.important ? (
                          <Badge variant="destructive" className="gap-1">
                            <AlertCircle className="h-3 w-3" />
                            Important
                          </Badge>
                        ) : null}
                        {thread.unreadCount > 0 ? (
                          <Badge variant="secondary">
                            {thread.unreadCount} unread
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="flex-1 flex flex-col h-full bg-card">
        {selectedThread ? (
          <>
            <div className="px-6 py-4 border-b bg-background/70">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-semibold truncate">
                  {selectedThread.subject}
                </h2>
                <Badge variant="outline">
                  {selectedThreadMessages.length} messages
                </Badge>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {Array.from(
                  new Map(
                    selectedThreadMessages
                      .flatMap((msg) => [
                        `${msg.fromName}|${msg.fromEmail}`,
                        ...msg.recipients.map((r) => `${r.name}|${r.email}`),
                      ])
                      .map((entry) => {
                        const [name, email] = entry.split("|");
                        return [entry, { name, email }] as const;
                      }),
                  ).values(),
                ).map((participant) => (
                  <Badge
                    key={`${participant.name}:${participant.email}`}
                    variant="secondary"
                  >
                    {participant.name} ({participant.email})
                  </Badge>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4">
              {selectedThreadMessages.map((messageItem, index) => {
                const isLatest = index === selectedThreadMessages.length - 1;

                return (
                  <article
                    key={messageItem.id}
                    className={`rounded-lg border p-4 md:p-5 shadow-xs ${
                      !messageItem.read
                        ? "bg-muted/30 border-primary/40"
                        : "bg-background"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <Avatar className="h-10 w-10 mt-0.5">
                          <AvatarFallback>
                            {getInitials(messageItem.fromName)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-semibold">
                              {messageItem.fromName}
                            </p>
                            <Badge variant="outline">
                              {actorLabel(messageItem.fromActorType)}
                            </Badge>
                            {isLatest ? (
                              <Badge variant="secondary">Latest</Badge>
                            ) : null}
                            {messageItem.important ? (
                              <Badge variant="destructive">Important</Badge>
                            ) : null}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {messageItem.fromEmail}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">
                          {formatDate(messageItem.sentAt)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatTime(messageItem.sentAt)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {messageItem.recipients.map((recipient) => (
                        <Badge key={recipient.id} variant="secondary">
                          To: {recipient.name} ({recipient.email})
                        </Badge>
                      ))}
                    </div>

                    <div className="mt-4 whitespace-pre-wrap text-sm leading-relaxed">
                      {messageItem.body}
                    </div>

                    <div className="mt-4 pt-3 border-t flex items-center gap-1 flex-wrap">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          updateMessageFlags(messageItem.id, {
                            starred: !messageItem.starred,
                          })
                        }
                        title={messageItem.starred ? "Unstar" : "Star"}
                      >
                        <Star
                          className={`h-4 w-4 ${messageItem.starred ? "fill-yellow-400 text-yellow-400" : ""}`}
                        />
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          updateMessageFlags(messageItem.id, {
                            important: !messageItem.important,
                          })
                        }
                        title={
                          messageItem.important
                            ? "Unmark Important"
                            : "Mark Important"
                        }
                      >
                        <AlertCircle
                          className={`h-4 w-4 ${messageItem.important ? "fill-red-500 text-red-500" : ""}`}
                        />
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          updateMessageFlags(messageItem.id, {
                            read: !messageItem.read,
                          })
                        }
                        title={
                          messageItem.read ? "Mark as unread" : "Mark as read"
                        }
                      >
                        {messageItem.read ? (
                          <MailOpen className="h-4 w-4" />
                        ) : (
                          <Mail className="h-4 w-4" />
                        )}
                      </Button>

                      <div className="flex-1" />

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openReply(messageItem, false)}
                      >
                        <Reply className="h-4 w-4 mr-1.5" />
                        Reply
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openReply(messageItem, true)}
                      >
                        <ReplyAll className="h-4 w-4 mr-1.5" />
                        Reply All
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            <div className="text-center">
              <MailPlus className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Select a thread to read</p>
              <p className="text-sm mt-1">
                or click + to compose a new message
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
