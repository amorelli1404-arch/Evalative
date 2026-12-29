"use client";

/**
 * components/dashboard/personal/NotificationsPart.tsx
 *
 * What the person is told about, and how. Only the ways the service and this
 * browser have are offered. A service without these settings gets no card.
 */

import { useState } from "react";
import { useUser } from "@clerk/nextjs";
import { isNotSwitchedOn } from "../../../lib/accountAccess";
import { ApiError, describeRequestError } from "../../../lib/api/client";
import { useNotificationSettings } from "../../../lib/api/hooks";
import type { NotificationChannel, NotificationSetting } from "../../../lib/api/notificationSettings";
import { notificationSettingLabel } from "../../../lib/notifications";
import { SecondaryButton } from "../cards";
import { ErrorState } from "../states";
import { COLORS, TYPE } from "../theme";
import { Td, Th } from "../ui";
import Part from "./Part";
import { useBrowserPush, type BrowserPush } from "./useBrowserPush";

const NOT_FOUND = 404;
const TITLE = "Notifications";
const BODY = { ...TYPE.body, color: COLORS.inkMuted } as const;
const CHANNEL_LABEL: Record<NotificationChannel, string> = { in_app: "Dashboard", push: "Browser", email: "Email" };

interface Choice {
  kind: string;
  channel: NotificationChannel;
  isOn: boolean;
}

interface ChoicesProps {
  settings: readonly NotificationSetting[];
  channels: readonly NotificationChannel[];
  /** The one being saved, shown as it will be. */
  pending: Choice | null;
  onChoose: (choice: Choice) => void;
}

function Choices({ settings, channels, pending, onChoose }: ChoicesProps) {
  const isOn = (setting: NotificationSetting, channel: NotificationChannel): boolean =>
    pending?.kind === setting.kind && pending.channel === channel ? pending.isOn : setting[channel];
  return (
    <table className="w-full" style={TYPE.body}>
      <caption className="sr-only">What you are told about, and where</caption>
      <thead>
        <tr>
          <Th>Tell me when</Th>
          {channels.map((channel) => <Th key={channel} className="!px-1 !text-center">{CHANNEL_LABEL[channel]}</Th>)}
        </tr>
      </thead>
      <tbody>
        {settings.map((setting) => (
          <tr key={setting.kind} style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
            <Td isRowHeader>{notificationSettingLabel(setting.kind)}</Td>
            {channels.map((channel) => (
              <Td key={channel} className="!p-0 align-middle">
                <label className="mx-auto flex h-11 w-11 cursor-pointer items-center justify-center">
                  <input
                    type="checkbox"
                    aria-label={`${notificationSettingLabel(setting.kind)}: ${CHANNEL_LABEL[channel]}`}
                    checked={isOn(setting, channel)}
                    onChange={(event) => onChoose({ kind: setting.kind, channel, isOn: event.target.checked })}
                    className="h-5 w-5"
                    style={{ accentColor: COLORS.accent }}
                  />
                </label>
              </Td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Turning this one browser on or off. The table says what it is told about. */
function ThisBrowser({ push, onStatus }: { push: BrowserPush; onStatus: (text: string | null) => void }) {
  const { status, isBusy, problem, turnOn, turnOff } = push;
  if (status === null) return null;
  const press = () => {
    onStatus(null);
    void (status === "on" ? turnOff() : turnOn());
  };
  return (
    <div className="flex flex-col items-start gap-3">
      {/* Always in the page, so a change is read out. */}
      <p role="status" style={BODY}>
        {status === "blocked" && "Your browser blocks notifications from Evalative. Allow them in the browser's settings for this site, then come back here."}
        {status === "on" && "This browser shows a notification when there is news you ticked under Browser, even while the dashboard is closed."}
        {status === "off" && "To get what you tick under Browser on this computer or phone, turn notifications on here. Your browser asks you to allow them."}
      </p>
      {status !== "blocked" && <SecondaryButton size="md" isBusy={isBusy} onClick={press}>{status === "on" ? "Turn off in this browser" : "Turn on in this browser"}</SecondaryButton>}
      {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
    </div>
  );
}

export default function NotificationsPart({ saved, onStatus }: { saved: string | null; onStatus: (text: string | null) => void }) {
  const { settings, error, refresh, change } = useNotificationSettings();
  const push = useBrowserPush(settings?.push_public_key ?? null);
  const { user } = useUser();
  const [pending, setPending] = useState<Choice | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  if (settings === undefined) {
    const isOffered = Boolean(error) && !isNotSwitchedOn(error) && !(error instanceof ApiError && error.status === NOT_FOUND);
    return isOffered ? <Part title={TITLE}><ErrorState message="Your notification settings could not be loaded." onRetry={() => void refresh()}>{describeRequestError(error)}</ErrorState></Part> : null;
  }

  const channels: NotificationChannel[] = ["in_app", ...(push.status !== null ? ["push" as const] : []), ...(settings.email_available ? ["email" as const] : [])];
  const choose = async (choice: Choice) => {
    // One at a time: each answer holds all of the settings.
    if (pending !== null) return;
    setPending(choice);
    setProblem(null);
    onStatus(null);
    try {
      await change(choice.kind, choice.channel, choice.isOn);
      onStatus("Notifications saved.");
    } catch (err) {
      setProblem(`That was not saved. ${describeRequestError(err)}`);
    } finally {
      setPending(null);
    }
  };

  return (
    <Part title={TITLE} description="What you are told about, and where. These choices are only yours." saved={saved}>
      <Choices settings={settings.settings} channels={channels} pending={pending} onChoose={(choice) => void choose(choice)} />
      {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
      {channels.length > 1 && <p style={BODY}>Whatever you get another way is in the dashboard list too.</p>}
      {settings.email_available && (
        <p style={BODY}>
          Emails go to {user?.primaryEmailAddress?.emailAddress ?? "the address of your account"}. They only say what kind of news there is. Names, addresses and prices stay in Evalative. Right after something happens you get at most one an hour, and the rest comes in one email a day. Emails about new leads do not wait for that hour.
        </p>
      )}
      <ThisBrowser push={push} onStatus={onStatus} />
    </Part>
  );
}
