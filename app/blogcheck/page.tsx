import { cookies } from "next/headers";
import { isIdeaAuthed } from "@/lib/oyk-idea/server";
import Board from "./Board";
import Login from "./Login";

export const dynamic = "force-dynamic";

export default async function BlogCheckPage() {
    const jar = await cookies();
    return isIdeaAuthed((name) => jar.get(name)?.value) ? <Board /> : <Login />;
}
