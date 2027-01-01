import { Logo } from "@/components/brand/logo";
import { Weave } from "@/components/brand/weave";
import { IDLE_MINUTES } from "@/lib/idle";

const FOLD = "transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]";

/**
 * Screens that come before the workspace: signing in, choosing one's password.
 *
 * The register, still closed: its cover takes the left of the screen (the top on a phone) and the
 * form is already on the page. When a child carries `data-leaving`, the cover folds back to
 * exactly where the navigation will be, and the workspace opens on the rest.
 */
export function Entrance({ title, description, children }: { title: string; description: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="group/entrance min-h-dvh pt-[112px] lg:pt-0 lg:pl-[44%]">
      <div
        className={`on-royal absolute inset-x-0 top-0 h-[112px] overflow-hidden bg-royal lg:fixed lg:inset-y-0 lg:right-auto lg:h-auto lg:w-[44%] ${FOLD} group-has-data-leaving/entrance:-translate-y-[56px] lg:group-has-data-leaving/entrance:translate-x-[calc(232px-100%)] lg:group-has-data-leaving/entrance:translate-y-0`}
      >
        <div className="absolute inset-0 transition-opacity duration-200 group-has-data-leaving/entrance:opacity-0">
          <Weave scale={8} lit className="max-lg:hidden" />
          <Weave scale={3.5} className="lg:hidden" />
        </div>
      </div>

      {/* Does not move: it is the logo of the navigation. */}
      <div className="absolute top-0 left-0 flex h-14 items-center px-4 lg:fixed lg:h-16 lg:px-6">
        <Logo inverse />
      </div>

      <main className="flex justify-center px-4 py-7 sm:py-14 lg:min-h-dvh lg:items-center lg:px-10">
        <div className="w-full max-w-[400px]">
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.01em]">{title}</h1>
          <div className="mt-1.5 text-[16px] text-ink-soft">{description}</div>
          {children}
          <p className="mt-7 border-t border-line pt-4 text-[13px] text-ink-soft">
            La session se ferme après {IDLE_MINUTES} minutes sans activité.
          </p>
        </div>
      </main>
    </div>
  );
}
