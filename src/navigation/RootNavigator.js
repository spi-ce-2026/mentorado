import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useTheme } from "react-native-paper";
import { useAuth } from "@mentorias/auth";

import AccountScreen from "../screens/AccountScreen";
import AcompanhamentoMentoriaScreen from "../screens/AcompanhamentoMentoriaScreen";
import AvaliarMentoriaScreen from "../screens/AvaliarMentoriaScreen";
import HomeScreen from "../screens/HomeScreen";
import LoginScreen from "../screens/LoginScreen";
import SolicitarMentoriaScreen from "../screens/SolicitarMentoriaScreen";
import SolicitarTrocaMentorScreen from "../screens/SolicitarTrocaMentorScreen";
import { getSemanticColors } from "../theme";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const MentoriaStackNav = createNativeStackNavigator();

function TabIcon({ name, color, size }) {
	return <MaterialCommunityIcons name={name} color={color} size={size} />;
}

// Pilha da aba Mentoria. Navegar para "Inicio" (aba do resgate de voucher) sobe até o navegador de abas.
function MentoriaStack() {
	const theme = useTheme();
	const semantic = getSemanticColors(theme);

	return (
		<MentoriaStackNav.Navigator
			initialRouteName="AcompanhamentoMentoria"
			screenOptions={{
				headerStyle: { backgroundColor: semantic.headerBg },
				headerTintColor: semantic.headerTint,
			}}>
			<MentoriaStackNav.Screen
				name="AcompanhamentoMentoria"
				component={AcompanhamentoMentoriaScreen}
				options={{ title: "Minhas mentorias", headerBackVisible: false, gestureEnabled: false }}
			/>
			<MentoriaStackNav.Screen
				name="SolicitarMentoria"
				component={SolicitarMentoriaScreen}
				options={{ title: "Solicitar mentoria" }}
			/>
			<MentoriaStackNav.Screen
				name="AvaliarMentoria"
				component={AvaliarMentoriaScreen}
				options={{ title: "Avaliar mentoria" }}
			/>
			<MentoriaStackNav.Screen
				name="SolicitarTrocaMentor"
				component={SolicitarTrocaMentorScreen}
				options={{ title: "Trocar mentor" }}
			/>
		</MentoriaStackNav.Navigator>
	);
}

function MainTabs() {
	const theme = useTheme();
	const semantic = getSemanticColors(theme);

	return (
		<Tab.Navigator
			screenOptions={{
				headerStyle: { backgroundColor: semantic.headerBg },
				headerTintColor: semantic.headerTint,
				tabBarActiveTintColor: theme.colors.primary,
				tabBarInactiveTintColor: theme.colors.onSurfaceVariant,
				tabBarStyle: {
					backgroundColor: theme.colors.surface,
					borderTopColor: semantic.cardBorder,
				},
			}}>
			<Tab.Screen
				name="Inicio"
				component={HomeScreen}
				options={{
					title: "Início",
					tabBarIcon: ({ color, size }) => <TabIcon name="home-outline" color={color} size={size} />,
				}}
			/>
			<Tab.Screen
				name="Mentoria"
				component={MentoriaStack}
				options={{
					headerShown: false,
					tabBarIcon: ({ color, size }) => (
						<TabIcon name="account-heart-outline" color={color} size={size} />
					),
				}}
			/>
			<Tab.Screen
				name="Conta"
				component={AccountScreen}
				options={{
					tabBarIcon: ({ color, size }) => (
						<TabIcon name="account-circle-outline" color={color} size={size} />
					),
				}}
			/>
		</Tab.Navigator>
	);
}

// Sem login, só existe a tela de login; depois do login, as abas do app.
export default function RootNavigator() {
	const { isAuthenticated } = useAuth();

	return (
		<Stack.Navigator screenOptions={{ headerShown: false }}>
			{isAuthenticated ? (
				<Stack.Screen name="Main" component={MainTabs} />
			) : (
				<Stack.Screen name="Login" component={LoginScreen} />
			)}
		</Stack.Navigator>
	);
}
