"use client";

import { TrashIcon } from "lucide-react";
import { Button } from "./ui/button";
import { useState } from "react";
import { deleteUserAction } from "@/actions/delete-user.action";
import { toast } from "sonner";

interface DeleteUserButtonProps {
  userId: string;
}

export default function DeleteUserButton({ userId }: DeleteUserButtonProps) {
  const [isPending, setIsPending] = useState(false);

  async function handleClick() {
    setIsPending(true);

    const { error } = await deleteUserAction({ userId });

    if (error) {
      toast.error(error);
    } else {
      toast.success("User deleted successfully!");
    }

    setIsPending(false);
  }

  return (
    <Button
      size={"icon"}
      variant={"destructive"}
      disabled={isPending}
      onClick={handleClick}
      className="size-7 rounded-sm"
    >
      <span className="sr-only">Delete User</span>
      <TrashIcon />
    </Button>
  );
}

export const PlaceholderDeleteUserButton = () => {
  return (
    <Button
      size={"icon"}
      variant={"destructive"}
      disabled
      className="size-7 rounded-sm"
    >
      <span className="sr-only">Delete User</span>
      <TrashIcon />
    </Button>
  );
};
