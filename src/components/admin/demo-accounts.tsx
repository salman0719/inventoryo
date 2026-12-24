"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useActionState, useEffect, useState } from "react";
import {
  createDemoAccountAction,
  createDemoTokenAction,
  deleteDemoAccountAction,
  type DemoCreateState,
  type DemoTokenState,
} from "@/app/admin/demos/actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, Select, hintClass, labelClass } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import {
  DEMO_DATASET_LABELS,
  DEMO_DATASETS,
  type DemoDataset,
} from "@/lib/demo-input";
import type { DemoAccount } from "@/lib/demos";

/**
 * The admin panel's demo account controls.
 *
 * A link is shown once and copied by hand, like an invite link: only its hash is
 * stored. Replacing a link invalidates the old one at once. Deleting is a second,
 * explicit step because it removes the business, its data and the account with no
 * undo.
 */
export function DemoAccountsPanel({ accounts }: { accounts: DemoAccount[] }) {
  return (
    <div className="flex flex-col gap-3">
      <CreateDemoForm />
      {accounts.length === 0 ? (
        <Notice title="No demo accounts yet">
          Create one above. You get a link to share; the demo needs no password
          or sign-in.
        </Notice>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded border border-line bg-surface">
          {accounts.map((account) => (
            <DemoAccountRow key={account.userId} account={account} />
          ))}
        </ul>
      )}
    </div>
  );
}

function CreateDemoForm() {
  const router = useRouter();
  const [state, action, pending] = useActionState<DemoCreateState, FormData>(
    createDemoAccountAction,
    {},
  );

  useEffect(() => {
    if (state.url) router.refresh();
  }, [state.url, router]);

  return (
    <section className="flex flex-col gap-2.5 rounded border border-line bg-panel px-3 py-3">
      <div>
        <h2 className="text-[13px] font-semibold">Create a demo account</h2>
        <p className="mt-0.5 max-w-[80ch] text-[11.5px] text-ink-muted">
          Opens a new business with the bundled demo catalogue, suppliers and
          sample orders. The link is shown once after you create it. It expires
          after 24 hours unless you set another time or tick Never expires.
        </p>
      </div>

      <form action={action} className="flex flex-wrap items-start gap-2">
        <label className="flex min-w-[220px] flex-1 flex-col gap-1">
          <span className={labelClass}>Business name</span>
          <Input
            name="businessName"
            required
            maxLength={80}
            autoComplete="off"
            placeholder="Demo Corner Cafe"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelClass}>Demo data</span>
          <Select
            name="dataset"
            defaultValue="cafe"
            className="min-[600px]:w-auto"
          >
            {DEMO_DATASETS.map((dataset) => (
              <option key={dataset} value={dataset}>
                {DEMO_DATASET_LABELS[dataset]}
              </option>
            ))}
          </Select>
        </label>
        <ExpiryField />
        <FieldAligned>
          <Button
            type="submit"
            variant="primary"
            pending={pending}
            pendingLabel="Creating…"
          >
            Create demo account
          </Button>
        </FieldAligned>
      </form>

      {state.error ? (
        <p role="alert" className="text-[11.5px] text-danger">
          {state.error}
        </p>
      ) : null}

      {state.url ? (
        <LinkResult
          url={state.url}
          note={`For ${state.businessName ?? "the new demo"}. ${expiryNote(state.expiresAt)}.`}
        />
      ) : null}
    </section>
  );
}

function DemoAccountRow({ account }: { account: DemoAccount }) {
  const router = useRouter();
  const [tokenState, tokenAction, tokenPending] = useActionState<
    DemoTokenState,
    FormData
  >(createDemoTokenAction, {});
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (tokenState.url) router.refresh();
  }, [tokenState.url, router]);

  const dataset = account.dataset as DemoDataset;

  return (
    <li className="flex flex-col gap-2 px-3 py-3">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-[13px] font-medium">{account.businessName}</span>
        <span className="text-[11px] text-ink-faint">
          {DEMO_DATASET_LABELS[dataset]}
        </span>
        <span className="ml-auto text-[11px] text-ink-faint">
          created {formatDay(account.createdAt)}
        </span>
      </div>

      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[11.5px] text-ink-muted">
        <span className="font-mono text-[11px]">{account.email}</span>
        <span>
          {account.products} {account.products === 1 ? "product" : "products"}
        </span>
        <span
          className={account.linkActive ? "text-success" : "text-ink-faint"}
        >
          {account.linkActive && account.linkExpiresAt
            ? `Link active until ${formatDateTime(account.linkExpiresAt)}`
            : account.linkActive
              ? "Link never expires"
              : account.linkExpiresAt
                ? `Link expired ${formatDateTime(account.linkExpiresAt)}`
                : "No link yet"}
        </span>
      </div>

      <div className="flex flex-wrap items-start gap-2">
        <form action={tokenAction} className="flex flex-wrap items-start gap-2">
          <input type="hidden" name="accountId" value={account.userId} />
          <ExpiryField />
          <FieldAligned>
            <Button
              type="submit"
              size="sm"
              variant="secondary"
              pending={tokenPending}
              pendingLabel="Making link…"
            >
              {account.linkActive ? "Replace link" : "Create new link"}
            </Button>
          </FieldAligned>
        </form>
        <FieldAligned>
          <Button
            type="button"
            size="sm"
            variant="danger"
            onClick={() => setConfirming(true)}
          >
            Delete account…
          </Button>
        </FieldAligned>
      </div>

      {tokenState.error ? (
        <p role="alert" className="text-[11.5px] text-danger">
          {tokenState.error}
        </p>
      ) : null}

      {tokenState.url ? (
        <LinkResult
          url={tokenState.url}
          note={`${expiryNote(tokenState.expiresAt)}. Any previous link stopped working.`}
        />
      ) : null}

      {confirming ? (
        <div
          role="group"
          aria-label={`Confirm deleting ${account.businessName}`}
          className="flex flex-col gap-2 rounded border border-danger bg-danger-soft px-2.5 py-2"
        >
          <p className="text-[12px] text-danger">
            <strong>Delete {account.businessName}?</strong> This removes the
            demo business, all of its data and the account. This cannot be
            undone.
          </p>
          <div className="flex flex-wrap gap-2">
            <form action={deleteDemoAccountAction}>
              <input type="hidden" name="accountId" value={account.userId} />
              <Button type="submit" size="sm" variant="danger">
                Delete permanently
              </Button>
            </form>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setConfirming(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  );
}

/**
 * Keep a button level with the inputs when sibling fields have notes below them.
 * The empty span reserves the same label line the fields put above their control,
 * so every control in the row starts at the same height.
 */
function FieldAligned({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span aria-hidden="true" className={`${labelClass} invisible`}>
        &nbsp;
      </span>
      {children}
    </div>
  );
}

function ExpiryField() {
  return (
    <div className="flex flex-col gap-1">
      <label className="flex flex-col gap-1">
        <span className={labelClass}>Link expires (UTC)</span>
        <Input
          type="datetime-local"
          name="expiresAt"
          className="min-[600px]:w-auto"
        />
      </label>
      <label className="flex items-center gap-1.5 text-[11.5px] text-ink-muted">
        <Checkbox name="neverExpires" />
        Never expires
      </label>
      <span className={hintClass}>
        Leave empty for 24 hours, or tick Never expires. Otherwise up to 30
        days.
      </span>
    </div>
  );
}

function LinkResult({ url, note }: { url: string; note: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-col gap-1.5 rounded border border-line bg-surface px-2.5 py-2">
      <p className="text-[11px] text-ink-muted">
        Copy this now — it is shown once. Making a new link replaces this one.
      </p>
      <code className="break-all font-mono text-[11px]">{url}</code>
      <p className="text-[11px] text-ink-faint">{note}</p>
      <div className="flex items-center gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={copy}>
          Copy link
        </Button>
        {copied ? (
          <span role="status" className="text-[11px] text-success">
            Copied
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** Fixed to UTC so the server and the browser render the same string. */
function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function expiryNote(iso: string | null | undefined): string {
  if (iso === null) return "Never expires";
  return `Expires ${formatDateTime(iso)}`;
}

function formatDateTime(iso: string | undefined): string {
  if (!iso) return "soon";
  const text = new Date(iso).toLocaleString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  });
  return `${text} UTC`;
}
