"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { releasedItemIds, type Release } from "@hirono/catalog";
import type { FriendsDirectoryData } from "@/lib/friends-store";

type SessionData = {
  releases: Release[];
  total: number;
  avatarPath: string | null;
  setAvatarPath: (path: string) => void;
  directory: FriendsDirectoryData | null;
  setDirectory: (data: FriendsDirectoryData) => void;
};

const Context = createContext<SessionData | null>(null);

export function SessionDataProvider({ releases, initialDirectory, initialAvatarPath, children }: {
  releases: Release[];
  initialDirectory: FriendsDirectoryData | null;
  initialAvatarPath: string | null;
  children: ReactNode;
}) {
  const [avatarPath, setAvatarPath] = useState(initialAvatarPath);
  const [directory, setDirectory] = useState(initialDirectory);
  const total = useMemo(() => releasedItemIds(releases).size, [releases]);
  return <Context.Provider value={{ releases, total, directory, setDirectory, avatarPath, setAvatarPath }}>{children}</Context.Provider>;
}

export function useSessionData() {
  const data = useContext(Context);
  if (!data) throw new Error("A signed-in session is required.");
  return data;
}
