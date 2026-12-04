import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/anime-episode/$episodeId')({
  component: RouteComponent,
})

function RouteComponent() {
  return <div>Hello "/anime-episode/$episodeId"!</div>
}
