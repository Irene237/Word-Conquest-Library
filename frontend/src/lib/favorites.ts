import { api } from "./api";
import type { Book } from "./catalog";

export async function getFavorites(): Promise<Book[]> {
  const response = await api.get("/favorites");
  return response.data.data;
}

export async function isFavorite(bookId: number): Promise<boolean> {
  const response = await api.get(`/favorites/${bookId}`);
  return Boolean(response.data.is_favorite);
}

export async function addFavorite(bookId: number): Promise<void> {
  await api.post(`/favorites/${bookId}`);
}

export async function removeFavorite(bookId: number): Promise<void> {
  await api.delete(`/favorites/${bookId}`);
}
