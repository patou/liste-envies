import { Routes } from "@angular/router";

import { WishListGuard } from "./service/wishListResolve";
import { WishListItemsResolver } from "./service/wishListItemsResolve";
import { IsConnectedGuard } from "./service/is-connected.guard";

import { IsNotConnectedGuard } from "./service/is-not-connected.guard";
import { IsOwnerGuard } from "./service/is-owner.guard";
import { WishListItemsArchivedResolver } from "./service/wishListItemsArchivedResolve";

import { WishListItemsReceivedResolver } from "./service/wishListItemsReceivedResolve";

export const routes: Routes = [
  {
    path: "",
    loadComponent: () =>
      import("./component/page/page.component").then(m => m.PageComponent),
    children: [
      {
        path: "",
        loadComponent: () =>
          import("./page/home/home.component").then(m => m.HomeComponent)
      },
      {
        path: "addList",
        loadComponent: () =>
          import("./page/add-list/add-update-list.component").then(
            m => m.AddUpdateListComponent
          ),
        canActivate: [IsConnectedGuard]
      },
      {
        path: "about",
        loadComponent: () =>
          import("./page/about/about-page.component").then(
            m => m.AboutPageComponent
          )
      },
      {
        path: "connect",
        canActivate: [IsNotConnectedGuard],
        loadComponent: () =>
          import("./page/connect/connect.component").then(
            m => m.ConnectComponent
          )
      },
      {
        path: "notExist",
        loadComponent: () =>
          import("./page/not-exists/not-exists.component").then(
            m => m.NotExistsComponent
          )
      },
      {
        path: "received",
        loadComponent: () =>
          import("./page/received/received.component").then(
            m => m.ReceivedComponent
          ),
        canActivate: [IsConnectedGuard],
        resolve: {
          whishesItems: WishListItemsReceivedResolver
        }
      },
      {
        path: ":listId",
        canActivate: [WishListGuard],
        canDeactivate: [WishListGuard],
        children: [
          { path: "", redirectTo: "toOffer", pathMatch: "full" },
          {
            path: "edit",
            loadComponent: () =>
              import("./page/add-list/add-update-list.component").then(
                m => m.AddUpdateListComponent
              ),
            canActivate: [IsConnectedGuard, IsOwnerGuard]
          },
          {
            path: "archived",
            resolve: {
              whishesItems: WishListItemsArchivedResolver
            },
            loadComponent: () =>
              import("./page/list/list.component").then(m => m.ListComponent),
            canActivate: [IsConnectedGuard]
          },
          {
            path: "toOffer",
            resolve: {
              whishesItems: WishListItemsResolver
            },
            loadComponent: () =>
              import("./page/list/list.component").then(m => m.ListComponent)
          }
        ]
      }
    ]
  }
];
