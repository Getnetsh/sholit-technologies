"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";

import {
  createLeadAction,
  searchCRMCustomers,
} from "./crm-actions";

import { LEAD_PRIORITIES } from "./crm-types";

import type {
  CRMPage,
  Customer,
  LeadCreate,
  LeadPriority,
} from "./crm-types";

type CustomerMode = "none" | "new" | "existing";

export default function CRMCreateLead() {
  const router = useRouter();

  const dialog = useRef<HTMLDialogElement>(null);
  const saving = useRef(false);
  const searchVersion = useRef(0);

  const [mode, setMode] =
    useState<CustomerMode>("none");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  const [customers, setCustomers] =
    useState<CRMPage<Customer> | null>(null);

  const [selected, setSelected] =
    useState<Customer | null>(null);

  function close() {
    if (saving.current) return;

    searchVersion.current += 1;
    setSearching(false);

    dialog.current?.close();
  }

  async function findCustomers(page = 1) {
    const version = ++searchVersion.current;

    setSearching(true);
    setSearchError("");

    try {
      const result = await searchCRMCustomers(
        search,
        page,
      );

      if (version !== searchVersion.current) return;

      if (result.status === "success") {
        setCustomers(result.data);
      } else {
        setSearchError(result.message);
      }
    } catch {
      if (version === searchVersion.current) {
        setSearchError("Customer search failed.");
      }
    } finally {
      if (version === searchVersion.current) {
        setSearching(false);
      }
    }
  }

  async function submit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (saving.current) return;

    const form = event.currentTarget;
    const values = new FormData(form);

    const title = String(
      values.get("title") || "",
    ).trim();

    const priority = String(
      values.get("priority") || "medium",
    ) as LeadPriority;

    const followUp = String(
      values.get("follow_up") || "",
    );

    const payload: LeadCreate = {
      title,
      priority,
      next_follow_up_at: followUp
        ? followUp + ":00Z"
        : null,
    };

    setError("");

    if (!title || title.length > 160) {
      setError("Enter a valid opportunity title.");
      return;
    }

    if (mode === "existing") {
      if (!selected) {
        setError("Select an existing customer.");
        return;
      }

      payload.customer_id = selected.id;
    }

    if (mode === "new") {
      payload.customer = {
        name: String(
          values.get("customer_name") || "",
        ).trim(),
        email: String(
          values.get("customer_email") || "",
        ).trim(),
        company: String(
          values.get("customer_company") || "",
        ).trim() || null,
        telephone: String(
          values.get("customer_telephone") || "",
        ).trim() || null,
      };
    }

    saving.current = true;
    setBusy(true);

    try {
      const result = await createLeadAction(payload);

      if (result.status !== "success") {
        setError(result.message);

        if (result.status === "unavailable") {
          setError(
            "Creation could not be confirmed. Refresh the pipeline before retrying.",
          );
        }

        return;
      }

      form.reset();

      setMode("none");
      setSelected(null);
      setCustomers(null);
      setSearch("");
      setSearchError("");

      searchVersion.current += 1;
      setSearching(false);

      dialog.current?.close();

      setNotice("Opportunity created successfully.");

      router.refresh();
    } catch {
      setError(
        "Creation could not be confirmed. Refresh the pipeline before retrying.",
      );
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="crm-create-control">
      <button
        type="button"
        className="crm-primary-button"
        onClick={() => {
          setNotice("");
          setError("");
          dialog.current?.showModal();
        }}
      >
        + New opportunity
      </button>

      {notice && (
        <p role="status" className="crm-form-success">
          {notice}
        </p>
      )}

      <dialog
        ref={dialog}
        className="crm-detail-dialog"
        aria-labelledby="crm-create-title"
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
      >
        <header className="crm-detail-heading">
          <h2 id="crm-create-title">
            Create opportunity
          </h2>

          <button
            type="button"
            className="crm-secondary-button"
            disabled={busy}
            onClick={close}
          >
            Close
          </button>
        </header>

        <form
          className="crm-form"
          onSubmit={submit}
        >
          <fieldset disabled={busy}>
            <label>
              Opportunity title
              <input
                name="title"
                required
                maxLength={160}
                placeholder="Enterprise software project"
              />
            </label>

            <label>
              Priority
              <select
                name="priority"
                defaultValue="medium"
              >
                {LEAD_PRIORITIES.map((priority) => (
                  <option
                    key={priority}
                    value={priority}
                  >
                    {priority}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Next follow-up (UTC)
              <input
                type="datetime-local"
                name="follow_up"
                step={60}
              />
            </label>

            <label>
              Customer association
              <select
                value={mode}
                onChange={(event) => {
                  const value = event.target.value as CustomerMode;

                  searchVersion.current += 1;

                  setMode(value);
                  setSearching(false);
                  setSearchError("");
                  setSelected(null);
                  setCustomers(null);
                }}
              >
                <option value="none">
                  No customer yet
                </option>

                <option value="new">
                  Create new customer
                </option>

                <option value="existing">
                  Select existing customer
                </option>
              </select>
            </label>

            {mode === "new" && (
              <div className="crm-form-grid">
                <label>
                  Customer name
                  <input
                    name="customer_name"
                    required
                    maxLength={160}
                  />
                </label>

                <label>
                  Email
                  <input
                    type="email"
                    name="customer_email"
                    required
                    maxLength={254}
                  />
                </label>

                <label>
                  Company
                  <input
                    name="customer_company"
                    maxLength={160}
                  />
                </label>

                <label>
                  Telephone
                  <input
                    type="tel"
                    name="customer_telephone"
                    maxLength={160}
                  />
                </label>
              </div>
            )}

            {mode === "existing" && (
              <div className="crm-customer-picker">
                <label>
                  Search customers
                  <input
                    type="search"
                    value={search}
                    maxLength={160}
                    onChange={(event) => {
                      searchVersion.current += 1;
                      setSearch(event.target.value);
                      setSearching(false);
                      setCustomers(null);
                      setSearchError("");
                    }}
                    placeholder="Name, email or company"
                  />
                </label>

                <button
                  type="button"
                  className="crm-secondary-button"
                  disabled={searching}
                  onClick={() => findCustomers(1)}
                >
                  {searching
                    ? "Searching..."
                    : "Search customers"}
                </button>

                {searchError && (
                  <p role="alert">{searchError}</p>
                )}

                {selected && (
                  <p role="status">
                    Selected: {selected.name}
                  </p>
                )}

                {customers && (
                  <>
                    {customers.items.length === 0 && (
                      <p>No matching customers.</p>
                    )}

                    <div className="crm-customer-results">
                      {customers.items.map((customer) => (
                        <button
                          type="button"
                          key={customer.id}
                          className="crm-customer-option"
                          aria-pressed={
                            selected?.id === customer.id
                          }
                          onClick={() => {
                            setSelected(customer);
                          }}
                        >
                          <strong>{customer.name}</strong>
                          <small>{customer.email}</small>
                        </button>
                      ))}
                    </div>

                    <div className="crm-form-buttons">
                      <button
                        type="button"
                        className="crm-secondary-button"
                        disabled={
                          searching || customers.page <= 1
                        }
                        onClick={() => {
                          findCustomers(customers.page - 1);
                        }}
                      >
                        Previous
                      </button>

                      <button
                        type="button"
                        className="crm-secondary-button"
                        disabled={
                          searching || !customers.has_next_page
                        }
                        onClick={() => {
                          findCustomers(customers.page + 1);
                        }}
                      >
                        Next
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            <p className="crm-data-caption">
              New opportunities begin in the New stage.
              Enter follow-up times in UTC.
            </p>
          </fieldset>

          {error && (
            <p className="crm-form-error" role="alert">
              {error}
            </p>
          )}

          <div className="crm-form-buttons">
            <button
              type="button"
              className="crm-secondary-button"
              disabled={busy}
              onClick={close}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="crm-primary-button"
              disabled={busy}
            >
              {busy ? "Creating..." : "Create opportunity"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
