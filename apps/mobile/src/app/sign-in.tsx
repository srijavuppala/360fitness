import { Redirect, router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Body, Button, Field, Icon, LinkText, Notice } from "../components/ui";
import { googleAllowedHere, renderGoogleButton } from "../lib/googleWeb";
import { ApiError } from "../lib/http";
import { useSession } from "../lib/session";
import { colors as c } from "../theme";

export default function SignIn() {
  const { user, signIn, signUp, signInWithGoogle, trySample } = useSession();
  const googleBox = useRef<View>(null);
  const showGoogle = Platform.OS === "web" && googleAllowedHere();
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!showGoogle || user) return;
    const el = googleBox.current as unknown as HTMLElement | null;
    if (!el) return;
    renderGoogleButton(el, async (idToken) => {
      setError(null);
      setBusy(true);
      try {
        await signInWithGoogle(idToken);
      } catch (e) {
        setError(
          e instanceof ApiError ? e.message : "Google sign-in did not work.",
        );
      } finally {
        setBusy(false);
      }
    }).catch(() => setError("Google sign-in did not load. Use email instead."));
  }, [showGoogle, user, signInWithGoogle]);

  if (user) return <Redirect href="/today" />;
  const creating = mode === "sign-up";

  const submit = async () => {
    const local: Record<string, string> = {};
    if (creating && !name.trim()) local.name = "Add your first name";
    if (!email.trim()) local.email = "Add your email";
    if (creating ? password.length < 8 : !password)
      local.password = creating
        ? "Use at least 8 characters"
        : "Add your password";
    setFields(local);
    setError(null);
    if (Object.keys(local).length) return;
    setBusy(true);
    try {
      if (creating) await signUp(name.trim(), email.trim(), password);
      else await signIn(email.trim(), password);
    } catch (e) {
      if (e instanceof ApiError) {
        setFields(e.fields);
        setError(e.message);
      } else setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.background }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={s.page}
          keyboardShouldPersistTaps="handled"
        >
          <View style={s.brand}>
            <View style={s.leaf}>
              <Icon name="leaf" size={22} color={c.onPrimary} />
            </View>
            <Text style={s.brandText}>360 fitness</Text>
          </View>
          <Text style={s.eyebrow}>A LITTLE BETTER, EVERY DAY</Text>
          <Text style={s.title} accessibilityRole="header">
            {creating ? "Create your account" : "Welcome back"}
          </Text>
          <Body muted>
            Log meals and workouts in a few taps, and keep an eye on the goals
            you set with your doctor.
          </Body>
          <View style={s.form}>
            {showGoogle ? (
              <>
                <View ref={googleBox} style={s.google} />
                <Text style={s.or}>or use your email</Text>
              </>
            ) : null}
            {creating ? (
              <Field
                label="First name"
                value={name}
                onChangeText={setName}
                autoComplete="given-name"
                textContentType="givenName"
                error={fields.name}
              />
            ) : null}
            <Field
              label="Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              error={fields.email}
            />
            <Field
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete={creating ? "new-password" : "current-password"}
              textContentType={creating ? "newPassword" : "password"}
              error={fields.password}
              hint={creating ? "At least 8 characters" : undefined}
              onSubmitEditing={submit}
            />
            {error ? <Notice>{error}</Notice> : null}
            <Button
              label={creating ? "Create account" : "Sign in"}
              onPress={submit}
              busy={busy}
            />
            <View style={{ alignItems: "center" }}>
              <LinkText
                label={
                  creating
                    ? "I already have an account"
                    : "New here? Create an account"
                }
                onPress={() => {
                  setMode(creating ? "sign-in" : "sign-up");
                  setFields({});
                  setError(null);
                }}
              />
            </View>
            {trySample ? (
              <View style={s.sample}>
                <Button
                  label="Look around with sample data"
                  kind="secondary"
                  onPress={async () => {
                    setError(null);
                    setBusy(true);
                    try {
                      await trySample();
                    } catch {
                      setError("The sample didn't open. Please try again.");
                      setBusy(false);
                    }
                  }}
                />
                <Text style={s.sampleNote}>
                  No sign-up. A made-up week of meals and workouts that starts
                  fresh each time.
                </Text>
              </View>
            ) : null}
            <View style={{ alignItems: "center", marginTop: 8 }}>
              <LinkText
                label="Privacy policy"
                onPress={() => router.push("/privacy")}
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: {
    padding: 24,
    paddingTop: 40,
    gap: 14,
    maxWidth: 480,
    width: "100%",
    alignSelf: "center",
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 20,
  },
  leaf: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: c.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  brandText: { fontSize: 22, fontWeight: "700", color: c.text },
  eyebrow: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.2,
    color: c.primary,
  },
  title: {
    fontSize: 30,
    fontWeight: "800",
    color: c.text,
    letterSpacing: -0.6,
  },
  form: { gap: 14, marginTop: 10 },
  google: { minHeight: 44, alignItems: "center" },
  or: { textAlign: "center", color: c.muted, fontSize: 13 },
  sample: {
    gap: 8,
    marginTop: 6,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: c.border,
  },
  sampleNote: { textAlign: "center", color: c.muted, fontSize: 12 },
});
