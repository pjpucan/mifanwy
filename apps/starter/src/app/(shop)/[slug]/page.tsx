import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { ContentPage, type Search, tokenOf } from "../../../components/content-page.tsx"
import { getPage, orNotFound } from "../../../lib/store.ts"

type Props = { params: Promise<{ slug: string }>; searchParams: Search }

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const page = await getPage((await params).slug, await tokenOf(searchParams))
  return { title: page?.title, description: page?.description || undefined }
}

export default async function ContentRoute({ params, searchParams }: Props) {
  const { slug } = await params
  if (slug === "home") redirect("/")
  return <ContentPage page={orNotFound(await getPage(slug, await tokenOf(searchParams)))} />
}
