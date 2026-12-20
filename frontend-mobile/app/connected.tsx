import React from "react";
import { useLocalSearchParams } from "expo-router";
import { ConnectedFlow, ConnectedEntry } from "@/components/connected/ConnectedFlow";

export default function Connected() {
  const { screen, restaurant, orderId } = useLocalSearchParams<{ screen?: string; restaurant?: string; orderId?: string }>();
  const initialPage: ConnectedEntry = screen === "cart" || screen === "orders" || screen === "detail" || screen === "confirmed"
    ? screen : restaurant ? "menu" : "shop";
  return <ConnectedFlow key={initialPage + (restaurant ?? "") + (orderId ?? "")} initialPage={initialPage} restaurant={restaurant} orderId={orderId} />;
}
