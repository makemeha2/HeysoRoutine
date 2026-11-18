import { SQLiteProvider } from "expo-sqlite";
import type { PropsWithChildren } from "react";
import { migrateDb } from "./migrations";

export function DatabaseProvider({ children }: PropsWithChildren) {
  return (
    <SQLiteProvider databaseName="heyso.db" onInit={migrateDb}>
      {children}
    </SQLiteProvider>
  );
}
