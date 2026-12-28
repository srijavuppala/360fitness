import { router } from "expo-router";
import { useState } from "react";
import {
  Body,
  Button,
  Field,
  Notice,
  Sheet,
} from "../../../shared/ui/components";
import { ApiError } from "../../../api/http";
import { useSession } from "../../auth/session";

export default function DeleteAccount() {
  const { deleteAccount, user } = useSession();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const noPassword = user?.hasPassword === false;
  const confirm = async () => {
    if (noPassword ? password.trim().toUpperCase() !== "DELETE" : !password) {
      setError(
        noPassword
          ? "Type DELETE to confirm."
          : "Enter your password to confirm.",
      );
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(noPassword ? "DELETE" : password);
      router.replace("/sign-in");
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "Couldn't delete the account.",
      );
      setBusy(false);
    }
  };

  return (
    <Sheet
      title="Delete account"
      footer={
        <Button
          label="Delete my account"
          kind="danger"
          onPress={confirm}
          busy={busy}
        />
      }
    >
      <Body>
        This permanently deletes the account for {user?.email} with all of its
        meals, workouts and goals. It can’t be undone.
      </Body>
      {noPassword ? (
        <Field
          label="Type DELETE to confirm"
          value={password}
          onChangeText={setPassword}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="DELETE"
        />
      ) : (
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
        />
      )}
      {error ? <Notice>{error}</Notice> : null}
    </Sheet>
  );
}
