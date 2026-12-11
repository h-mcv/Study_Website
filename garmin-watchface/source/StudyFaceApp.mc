import Toybox.Application;
import Toybox.WatchUi;
import Toybox.Lang;
class StudyFaceApp extends Application.AppBase {
    function initialize(){AppBase.initialize();}
    function getInitialView() as [WatchUi.Views] {return [new StudyHexFace()];}
}
