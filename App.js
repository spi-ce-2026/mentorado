import { NavigationContainer } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { PaperProvider } from "react-native-paper";
import { AuthProvider } from "@mentorias/auth";

import { ThemeProvider, useAppTheme } from "./src/context/ThemeContext";
import RootNavigator from "./src/navigation/RootNavigator";

function ThemedApp() {
	const { paperTheme, navigationTheme } = useAppTheme();

	return (
		<PaperProvider theme={paperTheme}>
			<AuthProvider>
				<NavigationContainer theme={navigationTheme}>
					<StatusBar style="light" />
					<RootNavigator />
				</NavigationContainer>
			</AuthProvider>
		</PaperProvider>
	);
}

// O AuthProvider usa componentes do React Native Paper, por isso fica dentro do PaperProvider.
export default function App() {
	return (
		<ThemeProvider>
			<ThemedApp />
		</ThemeProvider>
	);
}
