"use client";

import type { ComponentType } from "react";
import { Banner } from "@leafygreen-ui/banner";
import { Badge } from "@leafygreen-ui/badge";
import { Button } from "@leafygreen-ui/button";
import { Card } from "@leafygreen-ui/card";
import LeafyGreenProvider from "@leafygreen-ui/leafygreen-provider";
import { ProgressBar } from "@leafygreen-ui/progress-bar";
import { Option, Select } from "@leafygreen-ui/select";
import { TextArea } from "@leafygreen-ui/text-area";
import { TextInput } from "@leafygreen-ui/text-input";
import { Body, H2 } from "@leafygreen-ui/typography";

type AnyProps = Record<string, unknown>;

function compat(component: unknown): ComponentType<AnyProps> {
  return component as ComponentType<AnyProps>;
}

export const LgProvider = compat(LeafyGreenProvider);
export const LgBanner = compat(Banner);
export const LgBadge = compat(Badge);
export const LgButton = compat(Button);
export const LgCard = compat(Card);
export const LgProgressBar = compat(ProgressBar);
export const LgSelect = compat(Select);
export const LgOption = compat(Option);
export const LgTextArea = compat(TextArea);
export const LgTextInput = compat(TextInput);
export const LgBody = compat(Body);
export const LgH2 = compat(H2);
