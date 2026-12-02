import { Component, OnInit, input, output, viewChild } from "@angular/core";
import {
  MatFormField,
  MatLabel,
  MatInput,
  MatSuffix,
  MatError,
  MatHint
} from "@angular/material/input";
import { FormsModule } from "@angular/forms";
import { MatIcon } from "@angular/material/icon";
import { MatMiniFabButton } from "@angular/material/button";
import { FilePondModule, registerPlugin } from "ngx-filepond";
import FilePondPluginImageExifOrientation from "filepond-plugin-image-exif-orientation";
import FilePondPluginFileEncode from "filepond-plugin-file-encode";
import FilePondPluginImageResize from "filepond-plugin-image-resize";
import FilePondPluginImageTransform from "filepond-plugin-image-transform";
import FilePondPluginFileValidateType from "filepond-plugin-file-validate-type";

registerPlugin(
  FilePondPluginImageExifOrientation,
  FilePondPluginFileValidateType,
  FilePondPluginImageResize,
  FilePondPluginImageTransform,
  FilePondPluginFileEncode
);
import { MatGridList, MatGridTile } from "@angular/material/grid-list";

@Component({
  selector: "app-img-form",
  templateUrl: "./img-form.component.html",
  styleUrls: ["./img-form.component.scss"],
  imports: [
    MatFormField,
    MatLabel,
    MatInput,
    FormsModule,
    MatIcon,
    MatSuffix,
    MatMiniFabButton,
    MatError,
    FilePondModule,
    MatHint,
    MatGridList,
    MatGridTile
  ]
})
export class ImgFormComponent implements OnInit {
  public readonly imgs = input<string[]>(undefined);

  public newImages: string[];

  public readonly onChange = output<string[]>();

  public addImage = "";

  readonly myPond = viewChild<any>("myPond");

  pondOptions = {
    class: "my-filepond",
    multiple: true,
    acceptedFileTypes: "image/*",
    imageResizeTargetWidth: 400,
    imageCropAspectRatio: 1,
    imageTransformOutputMimeType: "image/jpeg",
    imageTransformOutputQuality: 50,
    allowFileEncode: true,
    labelIdle:
      'Glisser-déposer vos images ou <span class="filepond--label-action"> Parcourir votre ordinateur </span>',
    labelFileTypeNotAllowed: "Fichiers non authorisé",
    fileValidateTypeLabelExpectedTypes: "Seuls les images sont authorisés"
  };

  pondFiles = [];

  constructor() {}

  ngOnInit() {
    const imgs = this.imgs();
    this.newImages = imgs ? imgs.slice(0) : [];
  }

  public addImg(name: string) {
    if (name.length > 0) {
      if (this.newImages) {
        this.newImages.push(name);
      } else {
        this.newImages = [name];
      }

      this.emitChange();
      this.addImage = "";
    }
  }

  private emitChange() {
    this.onChange.emit(this.newImages);
  }

  public removeImg(index: number) {
    this.newImages.splice(index, 1);
    this.emitChange();
  }

  pondHandleAddFile(event: any) {
    this.addImg(event.file.getFileEncodeDataURL());
    if (!event.error && !event.status) {
      this.myPond().removeFile(event.file.id);
    }
  }
}
