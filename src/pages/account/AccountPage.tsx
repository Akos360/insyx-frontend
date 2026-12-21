import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LuDatabase, LuDownload, LuKeyRound, LuLogOut, LuTriangleAlert, LuUser } from "react-icons/lu";
import PasswordInput from "../../components/common/PasswordInput";
import { useAuth } from "../../auth/useAuth";
import { apiErrorMessage } from "../../api/errorMessage";
import { exportMyData } from "../../api/auth";
import { useToast } from "../../components/common/useToast";
import "./account.css";

function initialsFor(name: string | null, email: string): string {
  if (name && name.trim()) {
    const parts = name.trim().split(/\s+/);
    return (parts[0][0] + (parts[1]?.[0] ?? "")).toUpperCase();
  }
  return email[0]?.toUpperCase() ?? "?";
}

export default function AccountPage() {
  const navigate = useNavigate();
  const { user, logout, logoutAll, deleteAccount, updateProfile } = useAuth();
  const toast = useToast();
  const [dangerError, setDangerError] = useState<string | null>(null);
  const [dangerBusy, setDangerBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");

  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [affiliation, setAffiliation] = useState(user?.affiliation ?? "");
  const [detailsSubmitting, setDetailsSubmitting] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  async function handleDetailsSubmit(event: React.FormEvent) {
    event.preventDefault();
    setDetailsError(null);
    setDetailsSubmitting(true);
    try {
      await updateProfile({ name, email, affiliation });
      toast.show("Changes saved.");
    } catch (err) {
      setDetailsError(apiErrorMessage(err));
    } finally {
      setDetailsSubmitting(false);
    }
  }

  async function handlePasswordSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPasswordError(null);

    if (newPassword !== confirmNewPassword) {
      setPasswordError("New passwords don't match.");
      return;
    }

    setPasswordSubmitting(true);
    try {
      await updateProfile({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      toast.show("Password changed.");
    } catch (err) {
      setPasswordError(apiErrorMessage(err));
    } finally {
      setPasswordSubmitting(false);
    }
  }

  async function handleExport() {
    setExporting(true);
    try {
      const url = URL.createObjectURL(await exportMyData());
      const link = document.createElement("a");
      link.href = url;
      link.download = "insyx-data.json";
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("[AccountPage] data export failed", err);
      toast.show(apiErrorMessage(err, "Couldn't download your data. Please try again."), { tone: "error" });
    } finally {
      setExporting(false);
    }
  }

  async function handleLogout() {
    await logout();
    // RequireAuth already redirects to "/" on logout; a push would leave a duplicate history entry.
    navigate("/", { replace: true });
  }

  async function runDanger(action: () => Promise<void>) {
    setDangerError(null);
    setDangerBusy(true);
    try {
      await action();
      navigate("/", { replace: true });
    } catch (err) {
      setDangerError(apiErrorMessage(err));
      setDangerBusy(false);
    }
  }

  function handleDelete(e: React.FormEvent) {
    e.preventDefault();
    void runDanger(() => deleteAccount(deleteConfirm));
  }

  if (!user) return null;

  return (
    <main className="accountPage">
      <header className="accountHero">
        <span className="accountPhoto" aria-hidden="true">{initialsFor(user.name, user.email)}</span>
        <div className="accountHeroText">
          <h1 className="accountTitle">{user.name?.trim() || "Your profile"}</h1>
          <p className="accountHeroMeta">
            {user.email}
            {user.affiliation ? <> · {user.affiliation}</> : null}
          </p>
        </div>
        <button type="button" className="uiBtn uiBtnSecondary" onClick={handleLogout}>
          <LuLogOut aria-hidden="true" />
          Log out
        </button>
      </header>

      <section className="accountSection">
        <div className="accountSectionIntro">
          <h2><LuUser aria-hidden="true" /> Personal details</h2>
          <p>How you appear in Insyx, and the address used for login and emails.</p>
        </div>
        <form className="accountSectionBody" onSubmit={handleDetailsSubmit}>
          <div className="accountGrid">
            <label className="accountField">
              <span className="accountFieldLabel">Name</span>
              <input className="uiInput" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
            </label>
            <label className="accountField">
              <span className="accountFieldLabel">Affiliation</span>
              <input
                className="uiInput"
                value={affiliation}
                onChange={(event) => setAffiliation(event.target.value)}
                placeholder="University or organization"
                autoComplete="organization"
              />
            </label>
            <label className="accountField accountFieldWide">
              <span className="accountFieldLabel">Email</span>
              <input
                className="uiInput"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
              />
            </label>
          </div>

          {detailsError ? <p className="accountError" role="alert">{detailsError}</p> : null}

          <div className="accountFormFooter">
            <button type="submit" className="uiBtn uiBtnPrimary" disabled={detailsSubmitting}>
              {detailsSubmitting ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </section>

      <section className="accountSection">
        <div className="accountSectionIntro">
          <h2><LuKeyRound aria-hidden="true" /> Password</h2>
          <p>Enter your current password, then the new one twice. At least 10 characters.</p>
        </div>
        <form className="accountSectionBody" onSubmit={handlePasswordSubmit}>
          <div className="accountGrid">
            <label className="accountField accountFieldWide">
              <span className="accountFieldLabel">Current password</span>
              <PasswordInput
                className="uiInput"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                autoComplete="current-password"
              />
            </label>
            <label className="accountField">
              <span className="accountFieldLabel">New password</span>
              <PasswordInput
                className="uiInput"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                minLength={10}
                autoComplete="new-password"
              />
            </label>
            <label className="accountField">
              <span className="accountFieldLabel">Confirm new password</span>
              <PasswordInput
                className="uiInput"
                value={confirmNewPassword}
                onChange={(event) => setConfirmNewPassword(event.target.value)}
                autoComplete="new-password"
              />
            </label>
          </div>

          {passwordError ? <p className="accountError" role="alert">{passwordError}</p> : null}

          <div className="accountFormFooter">
            <button type="submit" className="uiBtn uiBtnPrimary" disabled={passwordSubmitting || !newPassword}>
              {passwordSubmitting ? "Saving…" : "Change password"}
            </button>
          </div>
        </form>
      </section>

      <section className="accountSection">
        <div className="accountSectionIntro">
          <h2><LuDatabase aria-hidden="true" /> Your data</h2>
          <p>Everything Insyx stores about you: account details and your research.</p>
        </div>
        <div className="accountSectionBody">
          <div className="accountActionRow">
            <div>
              <p className="accountActionTitle">Download my data</p>
              <p className="accountActionHelp">A JSON file with your account and all your research.</p>
            </div>
            <button type="button" className="uiBtn uiBtnSecondary" disabled={exporting} onClick={() => void handleExport()}>
              <LuDownload aria-hidden="true" />
              {exporting ? "Preparing…" : "Download my data"}
            </button>
          </div>
        </div>
      </section>

      <section className="accountSection accountDanger">
        <div className="accountSectionIntro">
          <h2><LuTriangleAlert aria-hidden="true" /> Danger zone</h2>
          <p>Actions that affect every session or remove your data.</p>
        </div>
        <div className="accountSectionBody">
          <div className="accountActionRow">
            <div>
              <p className="accountActionTitle">Log out of all devices</p>
              <p className="accountActionHelp">Signs out every browser and device, including this one.</p>
            </div>
            <button
              type="button"
              className="uiBtn uiBtnSecondary"
              disabled={dangerBusy}
              onClick={() => void runDanger(logoutAll)}
            >
              Log out everywhere
            </button>
          </div>
          <div className="accountActionRow">
            <div>
              <p className="accountActionTitle">Delete account</p>
              <p className="accountActionHelp">Permanently deletes your account and all your research. This cannot be undone.</p>
            </div>
            {deleteOpen ? null : (
              <button type="button" className="uiBtn uiBtnDanger" onClick={() => setDeleteOpen(true)}>
                Delete account
              </button>
            )}
          </div>
          {deleteOpen ? (
            <form className="accountDeleteForm" onSubmit={handleDelete}>
              <label className="accountField">
                <span className="accountFieldLabel">Type your password to confirm (Google-only accounts: your email)</span>
                <PasswordInput
                  className="uiInput"
                  value={deleteConfirm}
                  onChange={(e) => setDeleteConfirm(e.target.value)}
                  autoComplete="current-password"
                  autoFocus
                  required
                />
              </label>
              <div className="accountDeleteActions">
                <button
                  type="button"
                  className="uiBtn uiBtnSecondary"
                  onClick={() => {
                    setDeleteOpen(false);
                    setDeleteConfirm("");
                    setDangerError(null);
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="uiBtn uiBtnDanger" disabled={dangerBusy || !deleteConfirm}>
                  Delete permanently
                </button>
              </div>
            </form>
          ) : null}
          {dangerError ? <p className="accountError" role="alert">{dangerError}</p> : null}
        </div>
      </section>
    </main>
  );
}
