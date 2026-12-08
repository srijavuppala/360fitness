import { Redirect } from "expo-router";
import { View } from "react-native";
import {
  Body,
  Button,
  Loading,
  Notice,
  Title,
} from "../../../shared/ui/components";
import { useSession } from "../session";
import { colors } from "../../../shared/ui/theme";

/** Sends people to Today when signed in, otherwise to sign in. */
export default function Index() {
  const { ready, user, startupError, retry } = useSession();
  if (!ready)
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          backgroundColor: colors.background,
        }}
      >
        <Loading />
      </View>
    );
  if (startupError)
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          padding: 24,
          gap: 14,
          backgroundColor: colors.background,
        }}
      >
        <Title>We couldn’t connect</Title>
        <Notice>{startupError}</Notice>
        <Body muted>
          Your data is safe on the server. Try again once it’s running.
        </Body>
        <Button label="Try again" onPress={retry} />
      </View>
    );
  return <Redirect href={user ? "/today" : "/sign-in"} />;
}
