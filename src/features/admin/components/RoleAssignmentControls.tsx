"use client";

import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { hasPermission } from "@/shared/lib/permissions";
import {
  ROLE_TYPES,
  SYSTEM_ROLES,
  type RoleType,
  type SystemRole,
} from "@/shared/constants/roles";
import {
  changeRoleTypes,
  changeSystemRole,
  ROLE_REASON_MAX,
} from "@/features/admin/api/roles";
import { StyledSelect } from "@/shared/components/ui/StyledSelect";

const SYSTEM_ROLE_LABEL: Record<SystemRole, string> = {
  user: "Citizen",
  admin_secretary: "Queue Secretary",
  admin: "Administrator",
};

const SYSTEM_ROLE_HINT: Record<SystemRole, string> = {
  user: "No console access.",
  admin_secretary:
    "Works the approval queues. Cannot see citizens, bookings, disputes or categories.",
  admin: "Everything, including handing out roles.",
};

const ROLE_TYPE_LABEL: Record<RoleType, string> = {
  venueFoxer: "Venue Foxer",
  eventFoxer: "Event Foxer",
  providerFoxer: "Provider Foxer",
  investor: "Investor",
  organizer: "Event Coordinator",
};

// Event Coordinator (`organizer`) is a Provider who runs an event when its
// Event Foxer is absent, granted only by approving that application; the API
// refuses it here (api#463). Not offered, but someone who already holds it
// keeps it: `roleTypes` below still carries it through every save.
const ASSIGNABLE_ROLE_TYPES = ROLE_TYPES.filter((r) => r !== "organizer");

/**
 * Changing what a person is.
 *
 * Deliberately not a one-click control: the select and the checkboxes stage a
 * change and a second press commits it. This is the only write in the console
 * that hands out capability, and the API records every attempt — including the
 * refusals — so it should be hard to do by accident.
 *
 * The server refuses two things this component cannot know in advance: changing
 * your own roles, and demoting the last administrator. Those come back as a
 * message rather than a generic failure, so they are shown as-is.
 */
export function RoleAssignmentControls({
  citizen,
}: {
  citizen: {
    id: string;
    email?: string;
    systemRole?: string;
    roleType?: string[];
  };
}) {
  const viewer = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();

  const [systemRole, setSystemRole] = useState<SystemRole>(
    (citizen.systemRole as SystemRole) ?? "user",
  );
  const [roleTypes, setRoleTypes] = useState<RoleType[]>(
    (citizen.roleType ?? []) as RoleType[],
  );
  // What the server holds now. The `citizen` prop is the row as it was when
  // the panel opened and isn't refreshed by a save here, so comparing against
  // it made a second change in a row look like no change (app#482).
  const [savedSystemRole, setSavedSystemRole] = useState<SystemRole>(
    (citizen.systemRole as SystemRole) ?? "user",
  );
  const [savedRoleTypes, setSavedRoleTypes] = useState<RoleType[]>(
    (citizen.roleType ?? []) as RoleType[],
  );
  // Every override says why (app#476): sent as `reason` and kept in the audit
  // log (api#608). Cleared after each save so the next change gets its own.
  const [reason, setReason] = useState("");
  const trimmedReason = reason.trim();

  const mayAssign = hasPermission(viewer, "roles:assign");
  // The server refuses this too; hiding it first saves someone finding out the
  // hard way on their own row.
  const isSelf = viewer?.id === citizen.id || viewer?.userId === citizen.id;

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-data", "citizens"] });
    queryClient.invalidateQueries({ queryKey: ["admin-data"] });
  };

  const roleMutation = useMutation({
    mutationFn: (why: string) => changeSystemRole(citizen.id, systemRole, why),
    onSuccess: (updated, why) => {
      setSavedSystemRole(updated.systemRole);
      setReason("");
      toast.success(
        `${citizen.email ?? "User"} is now ${SYSTEM_ROLE_LABEL[updated.systemRole]}. Their sessions were ended.`,
        { description: `Reason: ${why}` },
      );
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const typesMutation = useMutation({
    mutationFn: (why: string) => changeRoleTypes(citizen.id, roleTypes, why),
    onSuccess: (updated, why) => {
      setSavedRoleTypes(updated.roleType);
      setReason("");
      toast.success("Platform roles updated. Their sessions were ended.", {
        description: `Reason: ${why}`,
      });
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!mayAssign) return null;

  const roleDirty = systemRole !== savedSystemRole;
  const current = new Set(savedRoleTypes);
  const typesDirty =
    roleTypes.length !== current.size || roleTypes.some((r) => !current.has(r));

  const toggle = (role: RoleType) =>
    setRoleTypes((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role],
    );

  return (
    <div className="col-span-2 md:col-span-4 mt-2 pt-5 border-t border-white/5">
      <p className="text-[9px] uppercase font-bold text-accent tracking-widest mb-3">
        Assign roles
      </p>

      {isSelf ? (
        <p className="text-[11px] text-white/40">
          This is your own account. Roles are changed by another administrator —
          nobody changes their own access.
        </p>
      ) : (
        <>
          <div className="mb-5">
            <label
              htmlFor={`role-reason-${citizen.id}`}
              className="block text-[10px] uppercase tracking-wider text-white/40 mb-2"
            >
              Reason for this change
            </label>
            <textarea
              id={`role-reason-${citizen.id}`}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={ROLE_REASON_MAX}
              rows={2}
              placeholder="Required. Kept in the audit log."
              className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-[12px] text-white placeholder:text-white/25 outline-none focus:border-accent/40"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* System role */}
            <div>
              <label
                htmlFor={`system-role-${citizen.id}`}
                className="block text-[10px] uppercase tracking-wider text-white/40 mb-2"
              >
                System role
              </label>
              <div className="flex items-center gap-2">
                <StyledSelect
                  id={`system-role-${citizen.id}`}
                  value={systemRole}
                  onChange={(v) => setSystemRole(v as SystemRole)}
                  options={SYSTEM_ROLES.map((r) => ({
                    value: r,
                    label: SYSTEM_ROLE_LABEL[r],
                  }))}
                  className="py-2 text-[12px] w-auto min-w-40"
                />
                <button
                  type="button"
                  disabled={
                    !roleDirty || !trimmedReason || roleMutation.isPending
                  }
                  onClick={() => roleMutation.mutate(trimmedReason)}
                  className="px-3 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider border transition-all bg-accent text-black border-accent disabled:opacity-25 disabled:pointer-events-none"
                >
                  {roleMutation.isPending ? "Saving…" : "Apply"}
                </button>
              </div>
              <p className="text-[10px] text-white/25 mt-2">
                {SYSTEM_ROLE_HINT[systemRole]}
              </p>
            </div>

            {/* Platform roles */}
            <div>
              <p className="block text-[10px] uppercase tracking-wider text-white/40 mb-2">
                Platform roles
              </p>
              <div className="flex flex-wrap gap-2">
                {ASSIGNABLE_ROLE_TYPES.map((r) => {
                  const on = roleTypes.includes(r);
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => toggle(r)}
                      aria-pressed={on}
                      className={`px-3 py-1.5 rounded-lg border text-[10px] font-bold uppercase tracking-wider transition-all ${
                        on
                          ? "bg-accent/15 text-accent border-accent/40"
                          : "bg-white/5 border-white/10 text-white/40 hover:text-white/70"
                      }`}
                    >
                      {ROLE_TYPE_LABEL[r]}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                disabled={
                  !typesDirty || !trimmedReason || typesMutation.isPending
                }
                onClick={() => typesMutation.mutate(trimmedReason)}
                className="mt-3 px-3 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider border transition-all bg-accent text-black border-accent disabled:opacity-25 disabled:pointer-events-none"
              >
                {typesMutation.isPending ? "Saving…" : "Apply roles"}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default RoleAssignmentControls;
