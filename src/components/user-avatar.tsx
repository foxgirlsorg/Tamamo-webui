import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'

/** The signed-in admin: the picture from single sign-on, else initials. */
export function UserAvatar({ name, hasPicture }: { name: string; hasPicture: boolean }) {
  return (
    <Avatar className="size-8">
      {hasPicture ? <AvatarImage src="/api/me/picture" alt="" /> : null}
      <AvatarFallback className="text-xs">{(name || 'admin').slice(0, 2).toUpperCase()}</AvatarFallback>
    </Avatar>
  )
}
