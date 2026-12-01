import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule } from "@angular/forms";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { beforeEach, describe, expect, it } from "vitest";
import { WishesListStore } from "../../state/wishes/wishes-list.store";
import { UserShareComponent } from "./user-share.component";

@Component({
  imports: [ReactiveFormsModule, UserShareComponent],
  template: `<app-user-share [formControl]="control" />`
})
class HostComponent {
  control = new FormControl([
    { email: "owner@x.fr", name: "Owner", type: "OWNER" }
  ]);
}

describe("UserShareComponent (partage d'une liste)", () => {
  let fixture: any;
  let host: HostComponent;
  let share: UserShareComponent;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [HostComponent, NoopAnimationsModule]
    });
    TestBed.inject(WishesListStore).set([
      { name: "a", owners: [{ email: "co@x.fr", name: "Co", type: "OWNER" }] },
      { name: "b", owners: [{ email: "co@x.fr", name: "Co", type: "OWNER" }] }
    ] as any);
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
    share = fixture.debugElement.children[0].componentInstance;
  });

  it("affiche les membres reçus du formulaire", () => {
    expect(share.value!.map(u => u.email)).toEqual(["owner@x.fr"]);
    expect(fixture.nativeElement.textContent).toContain("owner@x.fr");
    expect(share.empty).toBe(false);
  });

  it("ajouter des adresses séparées par une virgule crée des membres SHARED et met à jour le formulaire", () => {
    share.addEmailsControl.setValue("marie.dupont@x.fr, paul_2@y.fr");
    share.addUsers();
    const users = host.control.value as any[];
    expect(users.map(u => u.email)).toEqual([
      "owner@x.fr",
      "marie.dupont@x.fr",
      "paul_2@y.fr"
    ]);
    expect(users[1]).toMatchObject({ name: "marie dupont", type: "SHARED" });
    expect(users[2].name).toBe("paul");
    expect(share.addEmailsControl.value).toBe("");
  });

  it("case « propriétaire » : le membre ajouté est OWNER puis la case est remise à zéro", () => {
    share.addOwnersControl.setValue(true);
    share.addEmailsControl.setValue("nouveau@x.fr");
    share.addUsers();
    expect((host.control.value as any[])[1].type).toBe("OWNER");
    expect(share.addOwnersControl.value).toBe(false);
  });

  it("email invalide : le champ est en erreur", () => {
    share.addEmailsControl.setValue("pas-un-email");
    expect(share.addEmailsControl.valid).toBe(false);
  });

  it("champ vide : rien n'est ajouté", () => {
    share.addEmailsControl.setValue("");
    share.addUsers();
    expect((host.control.value as any[]).length).toBe(1);
  });

  it("retirer un membre met à jour le formulaire", () => {
    share.addEmailsControl.setValue("b@x.fr");
    share.addUsers();
    share.removeUser(share.value![0]);
    expect((host.control.value as any[]).map(u => u.email)).toEqual(["b@x.fr"]);
  });

  it("suggestions : propriétaires des listes existantes, sans doublon", () => {
    expect(share.users.map(u => u.email)).toEqual(["co@x.fr"]);
  });

  it("sélection d'une suggestion ajoute le membre", () => {
    share.selectedUsers({
      option: { value: { email: "co@x.fr", name: "Co" } }
    } as any);
    expect(share.value!.some(u => u.email === "co@x.fr")).toBe(true);
  });

  it("désactivation par le formulaire", () => {
    host.control.disable();
    expect(share.disabled).toBe(true);
    host.control.enable();
    expect(share.disabled).toBe(false);
  });
});
