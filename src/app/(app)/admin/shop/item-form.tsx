"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ITEM_IMAGE, ITEM_IMAGES } from "@/features/shop/images";
import type { ShopItemRow } from "@/features/shop/items-service";
import { cn } from "@/lib/utils";
import type { ActionResult } from "@/lib/action-result";
import { selectClass } from "../achievements/achievement-form";

type FormAction = (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;
type ItemType = "common" | "daily" | "special";

function FieldError({ errors }: { errors?: string[] }) {
  return errors?.length ? <p className="text-sm text-destructive">{errors[0]}</p> : null;
}

export function ItemForm({
  action,
  item,
  onDone,
}: {
  action: FormAction;
  item?: ShopItemRow;
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(item ? "บันทึกไอเทมแล้ว" : "เพิ่มไอเทมแล้ว");
      onDone();
    } else {
      toast.error(state.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const errors = state && !state.ok ? state.fieldErrors : undefined;
  // React 19 resets uncontrolled inputs after an action; re-seed them with what was submitted.
  const kept = state && !state.ok ? state.values : undefined;
  const value = (k: keyof ShopItemRow, fallback = "") =>
    kept?.[k] ?? (item?.[k] === null || item?.[k] === undefined ? fallback : String(item[k]));

  return (
    <form key={kept ? JSON.stringify(kept) : "initial"} action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="sf-name">ชื่อไอเทม</Label>
        <Input id="sf-name" name="name" defaultValue={value("name")} required />
        <FieldError errors={errors?.name} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="sf-description">รายละเอียด</Label>
        <Input id="sf-description" name="description" defaultValue={value("description")} />
        <FieldError errors={errors?.description} />
      </div>
      <ImagePicker
        initial={
          kept?.imagePath ??
          (item && item.imagePath !== ITEM_IMAGE[item.type] && ITEM_IMAGES.some((i) => i.path === item.imagePath)
            ? item.imagePath
            : "")
        }
        errors={errors?.imagePath}
      />
      {/* Stock as rendered: the server refuses the save if it changed meanwhile. */}
      {item?.type === "special" && <input type="hidden" name="expectedStock" value={item.stock ?? ""} />}
      <TypeFields
        locked={item?.hasPurchases === true}
        initialType={(kept?.type ?? item?.type ?? "common") as ItemType}
        value={value}
        errors={errors}
      />
      <Button type="submit" disabled={pending}>
        บันทึก
      </Button>
    </form>
  );
}

/** Remounts with the keyed form, so the selected type starts from the latest submitted value. */
function TypeFields({
  locked,
  initialType,
  value,
  errors,
}: {
  /** Bought already: the type can't change, so the select is read-only (value sent as a hidden input). */
  locked: boolean;
  initialType: ItemType;
  value: (k: keyof ShopItemRow, fallback?: string) => string;
  errors?: Record<string, string[]>;
}) {
  const [type, setType] = useState<ItemType>(initialType);
  const field = (id: string, name: keyof ShopItemRow, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={name}
        defaultValue={value(name)}
        {...props}
      />
      <FieldError errors={errors?.[name]} />
    </div>
  );
  return (
    <>
      <div className="flex flex-col gap-2">
        <Label htmlFor="sf-type">ประเภท</Label>
        {locked && <input type="hidden" name="type" value={initialType} />}
        <select
          id="sf-type"
          name={locked ? undefined : "type"}
          disabled={locked}
          className={selectClass}
          value={type}
          onChange={(e) => setType(e.target.value as ItemType)}
        >
          <option value="common">ทั่วไป</option>
          <option value="daily">รายวัน</option>
          <option value="special">พิเศษ</option>
        </select>
        {locked && <p className="text-xs text-muted-foreground">เปลี่ยนประเภทไม่ได้ เพราะมีการซื้อแล้ว</p>}
        <FieldError errors={errors?.type} />
      </div>
      {field("sf-price", "price", "ราคา", { type: "number", min: 1, max: 100000, required: true })}
      {type === "special" && field("sf-stock", "stock", "สต็อก", { type: "number", min: 0, required: true })}
      {type === "daily" && (
        <>
          {field("sf-daily-limit", "dailyLimit", "จำนวนต่อวัน", { type: "number", min: 1, required: true })}
          {field("sf-sale-start-time", "saleStartTime", "เวลาเริ่มขาย", { type: "time", step: 1, required: true })}
          {field("sf-sale-end-time", "saleEndTime", "เวลาสิ้นสุดขาย", { type: "time", step: 1, required: true })}
          {field("sf-sale-start-date", "saleStartDate", "วันที่เริ่มขาย", { type: "date" })}
          {field("sf-sale-end-date", "saleEndDate", "วันที่สิ้นสุดขาย", { type: "date" })}
        </>
      )}
    </>
  );
}

/** Preset images as a radio grid; "" means the type's default image. */
function ImagePicker({ initial, errors }: { initial: string; errors?: string[] }) {
  const [image, setImage] = useState(initial);
  const options = [{ path: "", label: "ค่าเริ่มต้น" }, ...ITEM_IMAGES];
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">รูปไอเทม</legend>
      <div className="grid max-h-56 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
        {options.map((o) => (
          <label
            key={o.path || "default"}
            className={cn(
              "relative flex cursor-pointer flex-col items-center gap-1 rounded-lg border p-2 text-center text-xs transition has-focus-visible:ring-2 has-focus-visible:ring-ring",
              image === o.path ? "border-primary bg-primary/10" : "hover:border-primary/40",
            )}
          >
            <input
              type="radio"
              name="imagePath"
              value={o.path}
              checked={image === o.path}
              onChange={() => setImage(o.path)}
              // Covers the whole tile, so a click anywhere on it lands on the radio itself.
              className="absolute inset-0 z-10 cursor-pointer opacity-0"
            />
            {o.path ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={o.path} alt="" className="size-12 object-contain" />
            ) : (
              <span className="flex size-12 items-center justify-center rounded-md border border-dashed text-muted-foreground">
                อัตโนมัติ
              </span>
            )}
            {o.label}
          </label>
        ))}
      </div>
      <FieldError errors={errors} />
    </fieldset>
  );
}
