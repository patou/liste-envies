import { TestBed } from "@angular/core/testing";
import {
  HttpTestingController,
  provideHttpClientTesting
} from "@angular/common/http/testing";
import { provideHttpClient } from "@angular/common/http";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { WishListApiService } from "./wish-list-api.service";
import { UserAPIService } from "./user-api.service";

describe("WishListApiService", () => {
  let api: WishListApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        WishListApiService,
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });
    api = TestBed.inject(WishListApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function expectCall(method: string, url: string, body: any = null) {
    const req = http.expectOne(url);
    expect(req.request.method).toBe(method);
    expect(req.request.body).toEqual(body);
    return req;
  }

  it("listAll : GET /api/list/", () => {
    let result: any;
    api.listAll().subscribe(r => (result = r));
    expectCall("GET", "/api/list/").flush([{ name: "a" }]);
    expect(result).toEqual([{ name: "a" }]);
  });

  it("wishList : GET /api/list/:name", () => {
    api.wishList("noel").subscribe();
    expectCall("GET", "/api/list/noel").flush({});
  });

  it("createOrUpdateList : POST avec la liste", () => {
    const list: any = { name: "noel", title: "Noël" };
    api.createOrUpdateList("noel", list).subscribe();
    expectCall("POST", "/api/list/noel", list).flush(list);
  });

  it("archiveWishList : PUT /archive", () => {
    api.archiveWishList("noel").subscribe();
    expectCall("PUT", "/api/list/noel/archive").flush({});
  });

  it("wishes, archivés et reçus : GET", () => {
    api.wishes("noel").subscribe();
    expectCall("GET", "/api/wishes/noel").flush([]);
    api.wishesArchived("noel").subscribe();
    expectCall("GET", "/api/wishes/noel/archived").flush([]);
    api.wishesReceived().subscribe();
    expectCall("GET", "/api/wishes/received").flush([]);
  });

  it("createWish et updateWish : POST", () => {
    const wish: any = { label: "Vélo" };
    api.createWish("noel", wish).subscribe();
    expectCall("POST", "/api/wishes/noel", wish).flush(wish);
    api.updateWish("noel", 12, wish).subscribe();
    expectCall("POST", "/api/wishes/noel/12", wish).flush(wish);
  });

  it("give, cancelGive, archive, delete", () => {
    api.give("noel", 3).subscribe();
    expectCall("PUT", "/api/wishes/noel/give/3").flush({});
    api.cancelGive("noel", 3).subscribe();
    expectCall("DELETE", "/api/wishes/noel/give/3").flush({});
    api.archive("noel", 3).subscribe();
    expectCall("PUT", "/api/wishes/noel/archive/3").flush({});
    api.delete("noel", 3).subscribe();
    expectCall("DELETE", "/api/wishes/noel/3").flush({});
  });

  it("comment : POST /addComment avec la note", () => {
    const note: any = { text: "super" };
    api.comment("noel", 3, note).subscribe();
    expectCall("POST", "/api/wishes/noel/3/addComment", note).flush({});
  });
});

describe("UserAPIService", () => {
  let api: UserAPIService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    api = TestBed.inject(UserAPIService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it("notifications, given, archived et my : GET", () => {
    api.notifications("a@b.fr").subscribe();
    http.expectOne("/api/utilisateur/a@b.fr/notifications").flush([]);
    api.given("a@b.fr").subscribe();
    http.expectOne("/api/utilisateur/a@b.fr/given").flush([]);
    api.archived("a@b.fr").subscribe();
    http.expectOne("/api/utilisateur/a@b.fr/archived").flush([]);
    api.my().subscribe();
    http.expectOne("/api/utilisateur/my").flush({});
  });
});
